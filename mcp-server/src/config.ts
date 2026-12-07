export const DEFAULT_API_URL = 'http://localhost:3000/api/v1';

export type Config = {
  apiUrl: string;
  email: string;
  password: string;
};

type Env = Record<string, string | undefined>;

export function readConfig(env: Env = process.env): Config {
  const apiUrl = env.NAILBABE_API_URL?.trim() || DEFAULT_API_URL;

  return {
    apiUrl: apiUrl.replace(/\/+$/, ''),
    email: env.NAILBABE_AGENT_EMAIL?.trim() ?? '',
    password: env.NAILBABE_AGENT_PASSWORD ?? '',
  };
}
