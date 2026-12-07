import { describe, it, expect, vi, afterEach } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { ApiError } from './api-client.js';
import { DATA_MODEL_URI } from './data-model.js';
import { createServer } from './server.js';

const SALON_ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';

function mockApi() {
  return {
    searchSalons: vi.fn(),
    getSalon: vi.fn(),
    listMyServices: vi.fn(),
    createService: vi.fn(),
  };
}

async function connect(api = mockApi()) {
  const server = createServer(api);
  const client = new Client({ name: 'test-client', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return { api, client };
}

async function callTool(client: Client, name: string, args: Record<string, unknown> = {}) {
  return (await client.callTool({ name, arguments: args })) as CallToolResult;
}

function textOf(result: CallToolResult): string {
  const [first] = result.content;
  return first.type === 'text' ? first.text : '';
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createServer – tools and resources', () => {
  it('lists the four NailBabe tools with descriptions and annotations', async () => {
    const { client } = await connect();

    const { tools } = await client.listTools();

    const byName = Object.fromEntries(tools.map((tool) => [tool.name, tool]));
    expect(Object.keys(byName).sort()).toEqual(['create_service', 'get_salon', 'list_my_services', 'search_salons']);
    for (const tool of tools) expect(tool.description?.length).toBeGreaterThan(50);
    expect(byName.search_salons.annotations?.readOnlyHint).toBe(true);
    expect(byName.get_salon.annotations?.readOnlyHint).toBe(true);
    expect(byName.list_my_services.annotations?.readOnlyHint).toBe(true);
    expect(byName.create_service.annotations?.readOnlyHint).toBe(false);
    expect(byName.create_service.description).toContain('WRITE');
  });

  it('publishes JSON schemas with required fields for create_service', async () => {
    const { client } = await connect();

    const { tools } = await client.listTools();

    const schema = tools.find((tool) => tool.name === 'create_service')?.inputSchema;
    expect(schema?.required).toEqual(expect.arrayContaining(['name', 'duration_minutes', 'price', 'category_id']));
    expect(schema?.properties?.price).toMatchObject({ type: 'number' });
  });

  it('lists and reads the data model resource', async () => {
    const { client } = await connect();

    const { resources } = await client.listResources();
    const { contents } = await client.readResource({ uri: DATA_MODEL_URI });

    expect(resources.map((resource) => resource.uri)).toEqual([DATA_MODEL_URI]);
    const [content] = contents;
    const text = 'text' in content ? content.text : '';
    expect(contents[0].mimeType).toBe('text/markdown');
    for (const table of ['## salon', '## nail_artist', '## service', '## category', '## regions']) {
      expect(text).toContain(table);
    }
    expect(text).toContain('| region_id | INT |');
    expect(text).toContain('| price | NUMERIC(10,2) |');
    expect(text).toContain('| duration_minutes | INT | NOT NULL, CHECK 1-480 |');
  });
});

describe('search_salons tool', () => {
  it('passes filters to the API client and returns the result as JSON', async () => {
    const api = mockApi();
    const body = { salons: [{ id: SALON_ID, name: 'Nail Studio' }], limit: 5, offset: 0, hasMore: true };
    api.searchSalons.mockResolvedValue(body);
    const { client } = await connect(api);

    const result = await callTool(client, 'search_salons', { name: ' Nail ', limit: 5 });

    expect(api.searchSalons).toHaveBeenCalledWith({ name: 'Nail', limit: 5 });
    expect(result.isError).toBeFalsy();
    expect(JSON.parse(textOf(result))).toEqual(body);
  });

  it.each([{ limit: 0 }, { limit: 51 }, { offset: -1 }])('rejects %j without calling the API', async (args) => {
    const api = mockApi();
    const { client } = await connect(api);

    const result = await callTool(client, 'search_salons', args);

    expect(result.isError).toBe(true);
    expect(api.searchSalons).not.toHaveBeenCalled();
  });
});

describe('get_salon tool', () => {
  it('returns the salon profile', async () => {
    const api = mockApi();
    const body = { salon: { id: SALON_ID, name: 'Agent Test Salon', artists: [], services: [] } };
    api.getSalon.mockResolvedValue(body);
    const { client } = await connect(api);

    const result = await callTool(client, 'get_salon', { salon_id: SALON_ID });

    expect(api.getSalon).toHaveBeenCalledWith(SALON_ID);
    expect(JSON.parse(textOf(result))).toEqual(body);
  });

  it('rejects a salon_id that is not a UUID without calling the API', async () => {
    const api = mockApi();
    const { client } = await connect(api);

    const result = await callTool(client, 'get_salon', { salon_id: 'abc' });

    expect(result.isError).toBe(true);
    expect(api.getSalon).not.toHaveBeenCalled();
  });

  it('returns a 404 API error as a tool error', async () => {
    const api = mockApi();
    api.getSalon.mockRejectedValue(new ApiError(404, 'Salon not found'));
    const { client } = await connect(api);

    const result = await callTool(client, 'get_salon', { salon_id: SALON_ID });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toBe('NailBabe API error (404): Salon not found');
  });
});

describe('list_my_services tool', () => {
  it('returns the services of the agent salon', async () => {
    const api = mockApi();
    api.listMyServices.mockResolvedValue({ services: [] });
    const { client } = await connect(api);

    const result = await callTool(client, 'list_my_services');

    expect(api.listMyServices).toHaveBeenCalledTimes(1);
    expect(JSON.parse(textOf(result))).toEqual({ services: [] });
  });

  it('reports an unreachable backend and keeps serving requests', async () => {
    const api = mockApi();
    api.listMyServices
      .mockRejectedValueOnce(new ApiError(null, 'NailBabe API is unreachable at http://localhost:3000/api/v1: fetch failed'))
      .mockResolvedValueOnce({ services: [] });
    const { client } = await connect(api);

    const first = await callTool(client, 'list_my_services');
    const second = await callTool(client, 'list_my_services');

    expect(first.isError).toBe(true);
    expect(textOf(first)).toBe(
      'NailBabe API error: NailBabe API is unreachable at http://localhost:3000/api/v1: fetch failed'
    );
    expect(second.isError).toBeFalsy();
  });

  it('hides unexpected errors behind a generic message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const api = mockApi();
    api.listMyServices.mockRejectedValue(new Error('boom'));
    const { client } = await connect(api);

    const result = await callTool(client, 'list_my_services');

    expect(result.isError).toBe(true);
    expect(textOf(result)).toBe('NailBabe MCP server error: unexpected failure, see server log');
  });
});

describe('create_service tool', () => {
  const valid = { name: 'Gel nohti', duration_minutes: 60, price: 35.5, category_id: 2 };

  it('creates the service through the API client', async () => {
    const api = mockApi();
    const created = { message: 'Service created successfully', service: { id: 's1', ...valid, price: '35.50' } };
    api.createService.mockResolvedValue(created);
    const { client } = await connect(api);

    const result = await callTool(client, 'create_service', { ...valid, name: '  Gel nohti ' });

    expect(api.createService).toHaveBeenCalledWith(valid);
    expect(JSON.parse(textOf(result))).toEqual(created);
  });

  it.each([
    { name: '   ' },
    { duration_minutes: 0 },
    { duration_minutes: 481 },
    { duration_minutes: 30.5 },
    { price: -1 },
    { price: 10.555 },
    { price: '35,50' },
    { category_id: 0 },
  ])('rejects %j without calling the API', async (override) => {
    const api = mockApi();
    const { client } = await connect(api);

    const result = await callTool(client, 'create_service', { ...valid, ...override });

    expect(result.isError).toBe(true);
    expect(api.createService).not.toHaveBeenCalled();
  });

  it('returns the backend 400 error for an unknown category', async () => {
    const api = mockApi();
    api.createService.mockRejectedValue(new ApiError(400, 'Invalid category_id'));
    const { client } = await connect(api);

    const result = await callTool(client, 'create_service', { ...valid, category_id: 999 });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toBe('NailBabe API error (400): Invalid category_id');
  });
});
