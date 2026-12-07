#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { NailBabeApiClient } from './api-client.js';
import { readConfig } from './config.js';
import { createServer } from './server.js';

async function main() {
  const config = readConfig();
  const server = createServer(new NailBabeApiClient(config));
  await server.connect(new StdioServerTransport());
  console.error(`NailBabe MCP server running on stdio (API: ${config.apiUrl})`);
}

main().catch((error) => {
  console.error('NailBabe MCP server failed to start:', error);
  process.exit(1);
});
