import { describe, it, expect } from 'vitest';
import { DEFAULT_API_URL, readConfig } from './config.js';

describe('readConfig', () => {
  it('uses the default API URL when NAILBABE_API_URL is not set', () => {
    const config = readConfig({});

    expect(config.apiUrl).toBe(DEFAULT_API_URL);
    expect(DEFAULT_API_URL).toBe('http://localhost:3000/api/v1');
  });

  it('uses the default API URL when NAILBABE_API_URL is empty', () => {
    const config = readConfig({ NAILBABE_API_URL: '  ' });

    expect(config.apiUrl).toBe(DEFAULT_API_URL);
  });

  it('uses NAILBABE_API_URL without trailing slashes', () => {
    const config = readConfig({ NAILBABE_API_URL: 'https://api.example.test/api/v1//' });

    expect(config.apiUrl).toBe('https://api.example.test/api/v1');
  });

  it('reads agent credentials from the environment', () => {
    const config = readConfig({
      NAILBABE_AGENT_EMAIL: ' agent@example.test ',
      NAILBABE_AGENT_PASSWORD: ' secret ',
    });

    expect(config.email).toBe('agent@example.test');
    expect(config.password).toBe(' secret ');
  });

  it('returns empty credentials when they are not set', () => {
    const config = readConfig({});

    expect(config.email).toBe('');
    expect(config.password).toBe('');
  });
});
