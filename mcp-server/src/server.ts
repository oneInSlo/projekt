import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { ApiError, type NailBabeApiClient } from './api-client.js';
import { DATA_MODEL_MARKDOWN, DATA_MODEL_URI } from './data-model.js';
import { createServiceShape, getSalonShape, searchSalonsShape } from './schemas.js';

export const SERVER_NAME = 'nailbabe';
export const SERVER_VERSION = '1.0.0';

type ApiMethods = Pick<NailBabeApiClient, 'searchSalons' | 'getSalon' | 'listMyServices' | 'createService'>;

function success(data: unknown): CallToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
}

function failure(error: unknown): CallToolResult {
  let text: string;
  if (error instanceof ApiError) {
    text = error.status === null
      ? `NailBabe API error: ${error.message}`
      : `NailBabe API error (${error.status}): ${error.message}`;
  } else {
    console.error('nailbabe tool error:', error);
    text = 'NailBabe MCP server error: unexpected failure, see server log';
  }
  return { isError: true, content: [{ type: 'text', text }] };
}

async function run(action: () => Promise<unknown>): Promise<CallToolResult> {
  try {
    return success(await action());
  } catch (error) {
    return failure(error);
  }
}

export function createServer(client: ApiMethods): McpServer {
  const server = new McpServer({ name: SERVER_NAME, version: SERVER_VERSION });

  server.registerTool(
    'search_salons',
    {
      title: 'Search salons',
      description:
        'Read-only. Searches active NailBabe salons by name, category and region (GET /salons/find-salon). ' +
        'All filters are optional and combined with AND. Returns { salons, limit, offset, hasMore }; ' +
        'each salon has id, name, description, category_id, category_name, region_id, region_name, address, city, ' +
        'postal_code, phone, email, instagram and image_url. Use hasMore with offset for paging.',
      inputSchema: searchSalonsShape,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (args) => run(() => client.searchSalons(args))
  );

  server.registerTool(
    'get_salon',
    {
      title: 'Get salon profile',
      description:
        'Read-only. Returns the profile of one active salon by its UUID (GET /salons/:id) as ' +
        '{ salon: { ...salon fields, artists: [...], services: [...] } }. artists are active nail artists ' +
        '(display_name, specialty, bio, experience_years); services have name, duration_minutes, price (EUR string) ' +
        'and category_name. Returns a 404 error when the salon does not exist or is inactive.',
      inputSchema: getSalonShape,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ salon_id }) => run(() => client.getSalon(salon_id))
  );

  server.registerTool(
    'list_my_services',
    {
      title: 'List services of the agent salon',
      description:
        'Read-only. Lists services of the salon managed by the agent account (GET /salons/my-salon/services). ' +
        'Takes no parameters. Returns { services: [...] } sorted by category and name; each service has id, name, ' +
        'duration_minutes, price (EUR string), category_id and category_name. An empty list means the salon has no services.',
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () => run(() => client.listMyServices())
  );

  server.registerTool(
    'create_service',
    {
      title: 'Create service in the agent salon',
      description:
        'WRITE: creates a new service in the salon managed by the agent account (POST /salons/my-salon/services); ' +
        'the salon cannot be chosen. Requires name (1-150 chars), duration_minutes (integer 1-480), ' +
        'price (EUR as a JSON number with a decimal point and at most 2 decimals, e.g. 35.5) and category_id ' +
        '(see resource nailbabe://data-model). Not idempotent: calling it twice creates two services. ' +
        'Returns { message, service } with the created service.',
      inputSchema: createServiceShape,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    (args) => run(() => client.createService(args))
  );

  server.registerResource(
    'data-model',
    DATA_MODEL_URI,
    {
      title: 'NailBabe data model',
      description:
        'Tables salon, nail_artist, service, category and regions as defined by the backend migrations, ' +
        'with columns, constraints, relationships and seed IDs for categories and regions.',
      mimeType: 'text/markdown',
    },
    (uri) => ({ contents: [{ uri: uri.href, mimeType: 'text/markdown', text: DATA_MODEL_MARKDOWN }] })
  );

  return server;
}
