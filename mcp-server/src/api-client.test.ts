import { describe, it, expect, vi } from 'vitest';
import { ApiError, NailBabeApiClient, isTokenRejection } from './api-client.js';
import type { Config } from './config.js';

const API_URL = 'http://api.test/api/v1';
const PASSWORD = 'agent-secret-password';
const SALON_ID = '11111111-2222-3333-4444-555555555555';

const config: Config = { apiUrl: API_URL, email: 'agent@example.test', password: PASSWORD };

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function loginResponse(token = 'token-1'): Response {
  return jsonResponse(200, { message: 'Login successful', user: { id: 'u1' }, accessToken: token });
}

function mockFetch(...responses: Array<Response | Error>) {
  const fn = vi.fn<typeof fetch>();
  for (const response of responses) {
    if (response instanceof Error) fn.mockRejectedValueOnce(response);
    else fn.mockResolvedValueOnce(response);
  }
  return fn;
}

function callAt(fn: ReturnType<typeof mockFetch>, index: number) {
  const [url, init] = fn.mock.calls[index];
  const headers = (init?.headers ?? {}) as Record<string, string>;
  return { url: String(url), method: init?.method, headers, body: init?.body as string | undefined };
}

async function captureError(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error('Expected promise to reject');
}

describe('isTokenRejection', () => {
  it('treats every 401 as a token rejection', () => {
    expect(isTokenRejection(401, 'Unauthorized. No token provided.')).toBe(true);
  });

  it('treats 403 token messages from the backend as token rejections', () => {
    expect(isTokenRejection(403, 'Token has expired. Please login again.')).toBe(true);
    expect(isTokenRejection(403, 'Invalid token format.')).toBe(true);
    expect(isTokenRejection(403, 'Forbidden - Invalid or expired token')).toBe(true);
  });

  it('does not treat other 403 responses as token rejections', () => {
    expect(isTokenRejection(403, 'Only a salon manager with a salon can manage services')).toBe(false);
  });

  it('does not treat other statuses as token rejections', () => {
    expect(isTokenRejection(404, 'token')).toBe(false);
    expect(isTokenRejection(500, 'Internal server error')).toBe(false);
  });
});

describe('NailBabeApiClient.login', () => {
  it('posts the agent credentials to /users/login and stores the token', async () => {
    const fetchFn = mockFetch(loginResponse('abc'));
    const client = new NailBabeApiClient(config, fetchFn);

    const token = await client.login();

    const call = callAt(fetchFn, 0);
    expect(token).toBe('abc');
    expect(call.url).toBe(`${API_URL}/users/login`);
    expect(call.method).toBe('POST');
    expect(call.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(call.body ?? '')).toEqual({ email: 'agent@example.test', password: PASSWORD });
  });

  it('names missing environment variables without calling the API', async () => {
    const fetchFn = mockFetch();
    const client = new NailBabeApiClient({ apiUrl: API_URL, email: '', password: '' }, fetchFn);

    const error = await captureError(client.login());

    expect(error.status).toBeNull();
    expect(error.message).toBe(
      'Missing environment variables: NAILBABE_AGENT_EMAIL, NAILBABE_AGENT_PASSWORD'
    );
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('names only the missing password variable and never its value', async () => {
    const fetchFn = mockFetch();
    const client = new NailBabeApiClient({ ...config, password: '' }, fetchFn);

    const error = await captureError(client.login());

    expect(error.message).toBe('Missing environment variables: NAILBABE_AGENT_PASSWORD');
  });

  it('reports a rejected login with the backend message and without the password', async () => {
    const fetchFn = mockFetch(jsonResponse(401, { message: 'Invalid email or password' }));
    const client = new NailBabeApiClient(config, fetchFn);

    const error = await captureError(client.login());

    expect(error.status).toBe(401);
    expect(error.message).toBe('Agent login failed: Invalid email or password');
    expect(error.message).not.toContain(PASSWORD);
  });

  it('reports a login response without an access token', async () => {
    const fetchFn = mockFetch(jsonResponse(200, { message: 'Login successful' }));
    const client = new NailBabeApiClient(config, fetchFn);

    const error = await captureError(client.login());

    expect(error.message).toBe('Agent login failed: no access token in response');
  });

  it('shares one login between concurrent requests', async () => {
    const fetchFn = mockFetch(
      loginResponse(),
      jsonResponse(200, { services: [] }),
      jsonResponse(200, { services: [] })
    );
    const client = new NailBabeApiClient(config, fetchFn);

    await Promise.all([client.listMyServices(), client.listMyServices()]);

    const loginCalls = fetchFn.mock.calls.filter(([url]) => String(url).endsWith('/users/login'));
    expect(loginCalls).toHaveLength(1);
  });
});

describe('NailBabeApiClient.request', () => {
  it('logs in once and reuses the bearer token', async () => {
    const fetchFn = mockFetch(
      loginResponse('token-1'),
      jsonResponse(200, { services: [] }),
      jsonResponse(200, { services: [] })
    );
    const client = new NailBabeApiClient(config, fetchFn);

    await client.listMyServices();
    await client.listMyServices();

    expect(fetchFn).toHaveBeenCalledTimes(3);
    expect(callAt(fetchFn, 1).headers.Authorization).toBe('Bearer token-1');
    expect(callAt(fetchFn, 2).headers.Authorization).toBe('Bearer token-1');
  });

  it('logs in again and retries once when the backend returns 401', async () => {
    const fetchFn = mockFetch(
      loginResponse('old'),
      jsonResponse(401, { message: 'Unauthorized. No token provided.' }),
      loginResponse('new'),
      jsonResponse(200, { services: [{ id: 's1' }] })
    );
    const client = new NailBabeApiClient(config, fetchFn);

    const result = await client.listMyServices();

    expect(result).toEqual({ services: [{ id: 's1' }] });
    expect(callAt(fetchFn, 2).url).toBe(`${API_URL}/users/login`);
    expect(callAt(fetchFn, 3).headers.Authorization).toBe('Bearer new');
  });

  it('logs in again when the backend reports an expired token with 403', async () => {
    const fetchFn = mockFetch(
      loginResponse('old'),
      jsonResponse(403, { message: 'Token has expired. Please login again.' }),
      loginResponse('new'),
      jsonResponse(200, { services: [] })
    );
    const client = new NailBabeApiClient(config, fetchFn);

    await client.listMyServices();

    expect(fetchFn).toHaveBeenCalledTimes(4);
    expect(callAt(fetchFn, 3).headers.Authorization).toBe('Bearer new');
  });

  it('does not log in again for a 403 that is not about the token', async () => {
    const fetchFn = mockFetch(
      loginResponse(),
      jsonResponse(403, { message: 'Only a salon manager with a salon can manage services' })
    );
    const client = new NailBabeApiClient(config, fetchFn);

    const error = await captureError(client.listMyServices());

    expect(error.status).toBe(403);
    expect(error.message).toBe('Only a salon manager with a salon can manage services');
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('fails without further attempts when the retried request is rejected again', async () => {
    const fetchFn = mockFetch(
      loginResponse('old'),
      jsonResponse(403, { message: 'Invalid token format.' }),
      loginResponse('new'),
      jsonResponse(403, { message: 'Invalid token format.' })
    );
    const client = new NailBabeApiClient(config, fetchFn);

    const error = await captureError(client.listMyServices());

    expect(error.status).toBe(403);
    expect(error.message).toBe('Invalid token format.');
    expect(fetchFn).toHaveBeenCalledTimes(4);
  });

  it('reports an unreachable backend with the API URL', async () => {
    const fetchFn = mockFetch(new TypeError('fetch failed'));
    const client = new NailBabeApiClient(config, fetchFn);

    const error = await captureError(client.listMyServices());

    expect(error.status).toBeNull();
    expect(error.message).toBe(`NailBabe API is unreachable at ${API_URL}: fetch failed`);
  });

  it('returns the backend message for a 500 response', async () => {
    const fetchFn = mockFetch(
      loginResponse(),
      jsonResponse(500, { message: 'Internal server error' })
    );
    const client = new NailBabeApiClient(config, fetchFn);

    const error = await captureError(client.listMyServices());

    expect(error.status).toBe(500);
    expect(error.message).toBe('Internal server error');
  });

  it('uses a generic message when the error body is not JSON', async () => {
    const fetchFn = mockFetch(loginResponse(), new Response('<html>oops</html>', { status: 502 }));
    const client = new NailBabeApiClient(config, fetchFn);

    const error = await captureError(client.listMyServices());

    expect(error.status).toBe(502);
    expect(error.message).toBe('Request failed (502)');
  });
});

describe('NailBabeApiClient.searchSalons', () => {
  it('calls /salons/find-salon with the given filters and skips empty ones', async () => {
    const body = { salons: [{ id: SALON_ID, name: 'Nail Studio' }], limit: 5, offset: 0, hasMore: false };
    const fetchFn = mockFetch(loginResponse(), jsonResponse(200, body));
    const client = new NailBabeApiClient(config, fetchFn);

    const result = await client.searchSalons({ name: 'Nail', category: '2', region: undefined, limit: 5, offset: 0 });

    const url = new URL(callAt(fetchFn, 1).url);
    expect(result).toEqual(body);
    expect(url.pathname).toBe('/api/v1/salons/find-salon');
    expect(Object.fromEntries(url.searchParams)).toEqual({ name: 'Nail', category: '2', limit: '5', offset: '0' });
    expect(callAt(fetchFn, 1).method).toBe('GET');
  });

  it('calls /salons/find-salon without a query string when there are no filters', async () => {
    const fetchFn = mockFetch(
      loginResponse(),
      jsonResponse(200, { salons: [], limit: 20, offset: 0, hasMore: false })
    );
    const client = new NailBabeApiClient(config, fetchFn);

    await client.searchSalons();

    expect(callAt(fetchFn, 1).url).toBe(`${API_URL}/salons/find-salon`);
  });
});

describe('NailBabeApiClient.getSalon', () => {
  it('returns the salon profile with artists and services', async () => {
    const body = {
      salon: {
        id: SALON_ID,
        name: 'Agent Test Salon',
        artists: [{ id: 'a1', display_name: 'Ana' }],
        services: [{ id: 's1', name: 'Gel', price: '35.00' }],
      },
    };
    const fetchFn = mockFetch(loginResponse(), jsonResponse(200, body));
    const client = new NailBabeApiClient(config, fetchFn);

    const result = await client.getSalon(SALON_ID);

    expect(callAt(fetchFn, 1).url).toBe(`${API_URL}/salons/${SALON_ID}`);
    expect(result.salon.artists).toHaveLength(1);
    expect(result.salon.services).toHaveLength(1);
  });

  it('returns a 404 error when the salon does not exist', async () => {
    const fetchFn = mockFetch(loginResponse(), jsonResponse(404, { message: 'Salon not found' }));
    const client = new NailBabeApiClient(config, fetchFn);

    const error = await captureError(client.getSalon(SALON_ID));

    expect(error.status).toBe(404);
    expect(error.message).toBe('Salon not found');
  });
});

describe('NailBabeApiClient.listMyServices', () => {
  it('calls GET /salons/my-salon/services', async () => {
    const fetchFn = mockFetch(loginResponse(), jsonResponse(200, { services: [] }));
    const client = new NailBabeApiClient(config, fetchFn);

    const result = await client.listMyServices();

    expect(result).toEqual({ services: [] });
    expect(callAt(fetchFn, 1).url).toBe(`${API_URL}/salons/my-salon/services`);
    expect(callAt(fetchFn, 1).body).toBeUndefined();
  });
});

describe('NailBabeApiClient.createService', () => {
  it('posts the service as JSON to /salons/my-salon/services', async () => {
    const service = { id: 's1', name: 'Gel', duration_minutes: 60, price: '35.50', category_id: 2 };
    const fetchFn = mockFetch(
      loginResponse(),
      jsonResponse(201, { message: 'Service created successfully', service })
    );
    const client = new NailBabeApiClient(config, fetchFn);

    const result = await client.createService({ name: 'Gel', duration_minutes: 60, price: 35.5, category_id: 2 });

    const call = callAt(fetchFn, 1);
    expect(result.service).toEqual(service);
    expect(call.method).toBe('POST');
    expect(call.url).toBe(`${API_URL}/salons/my-salon/services`);
    expect(call.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(call.body ?? '')).toEqual({ name: 'Gel', duration_minutes: 60, price: 35.5, category_id: 2 });
  });

  it('returns the backend validation error for an unknown category', async () => {
    const fetchFn = mockFetch(loginResponse(), jsonResponse(400, { message: 'Invalid category_id' }));
    const client = new NailBabeApiClient(config, fetchFn);

    const error = await captureError(
      client.createService({ name: 'Gel', duration_minutes: 60, price: 35, category_id: 999 })
    );

    expect(error.status).toBe(400);
    expect(error.message).toBe('Invalid category_id');
  });
});
