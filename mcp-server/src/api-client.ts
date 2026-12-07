import type { Config } from './config.js';

export class ApiError extends Error {
  readonly status: number | null;

  constructor(status: number | null, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function isTokenRejection(status: number, message: string): boolean {
  if (status === 401) return true;
  return status === 403 && /token/i.test(message);
}

type FetchFn = typeof fetch;

type Query = Record<string, string | number | undefined>;

type RequestOptions = {
  query?: Query;
  body?: unknown;
};

export type SearchSalonsParams = {
  name?: string;
  category?: string;
  region?: string;
  limit?: number;
  offset?: number;
};

export type CreateServiceParams = {
  name: string;
  duration_minutes: number;
  price: number;
  category_id: number;
};

export type Salon = Record<string, unknown>;
export type Service = Record<string, unknown>;

export type SearchSalonsResult = {
  salons: Salon[];
  limit: number;
  offset: number;
  hasMore: boolean;
};

export type SalonProfileResult = {
  salon: Salon & { artists: Record<string, unknown>[]; services: Service[] };
};

export type ServiceListResult = { services: Service[] };

export type CreateServiceResult = { message: string; service: Service };

const REQUIRED_ENV = [
  ['NAILBABE_AGENT_EMAIL', 'email'],
  ['NAILBABE_AGENT_PASSWORD', 'password'],
] as const;

async function readMessage(response: Response): Promise<string> {
  const data = (await response.json().catch(() => null)) as { message?: unknown } | null;
  if (typeof data?.message === 'string' && data.message) return data.message;
  return `Request failed (${response.status})`;
}

export class NailBabeApiClient {
  private readonly config: Config;
  private readonly fetchFn: FetchFn;
  private token: string | null = null;
  private pendingLogin: Promise<string> | null = null;

  constructor(config: Config, fetchFn: FetchFn = fetch) {
    this.config = config;
    this.fetchFn = fetchFn;
  }

  async login(): Promise<string> {
    if (!this.pendingLogin) {
      this.pendingLogin = this.performLogin().finally(() => {
        this.pendingLogin = null;
      });
    }
    return this.pendingLogin;
  }

  private async performLogin(): Promise<string> {
    const missing = REQUIRED_ENV.filter(([, key]) => !this.config[key]).map(([name]) => name);
    if (missing.length) {
      throw new ApiError(null, `Missing environment variables: ${missing.join(', ')}`);
    }

    const response = await this.send('/users/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email: this.config.email, password: this.config.password }),
    });

    if (!response.ok) {
      throw new ApiError(response.status, `Agent login failed: ${await readMessage(response)}`);
    }

    const data = (await response.json()) as { accessToken?: unknown };
    if (typeof data.accessToken !== 'string' || !data.accessToken) {
      throw new ApiError(response.status, 'Agent login failed: no access token in response');
    }

    this.token = data.accessToken;
    return this.token;
  }

  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const token = this.token ?? (await this.login());
    let response = await this.authorizedFetch(method, path, options, token);

    if (!response.ok) {
      const message = await readMessage(response);
      if (!isTokenRejection(response.status, message)) {
        throw new ApiError(response.status, message);
      }

      this.token = null;
      const freshToken = await this.login();
      response = await this.authorizedFetch(method, path, options, freshToken);

      if (!response.ok) {
        throw new ApiError(response.status, await readMessage(response));
      }
    }

    return (await response.json()) as T;
  }

  searchSalons(params: SearchSalonsParams = {}): Promise<SearchSalonsResult> {
    return this.request('GET', '/salons/find-salon', { query: params });
  }

  getSalon(salonId: string): Promise<SalonProfileResult> {
    return this.request('GET', `/salons/${encodeURIComponent(salonId)}`);
  }

  listMyServices(): Promise<ServiceListResult> {
    return this.request('GET', '/salons/my-salon/services');
  }

  createService(params: CreateServiceParams): Promise<CreateServiceResult> {
    return this.request('POST', '/salons/my-salon/services', { body: params });
  }

  private authorizedFetch(method: string, path: string, options: RequestOptions, token: string) {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    };
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';

    return this.send(this.withQuery(path, options.query), {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  }

  private withQuery(path: string, query?: Query): string {
    if (!query) return path;
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') params.set(key, String(value));
    }
    const search = params.toString();
    return search ? `${path}?${search}` : path;
  }

  private async send(path: string, init: RequestInit): Promise<Response> {
    try {
      return await this.fetchFn(`${this.config.apiUrl}${path}`, init);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new ApiError(null, `NailBabe API is unreachable at ${this.config.apiUrl}: ${reason}`);
    }
  }
}
