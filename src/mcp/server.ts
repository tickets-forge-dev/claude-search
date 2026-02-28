import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  ListToolsRequestSchema,
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
  CallToolRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

import { searchToolDefinition, handleSearch } from './tools/search.js';
import { findPromptDefinition, handleFind } from './prompts/find.js';
import { sessionsPromptDefinition, handleSessions } from './prompts/sessions.js';
import { projectsPromptDefinition, handleProjects } from './prompts/projects.js';

export class SearchMCPServer {
  private server: Server;
  private transport: StdioServerTransport | null = null;

  constructor() {
    this.server = new Server(
      { name: 'search', version: '1.0.0' },
      { capabilities: { tools: {}, prompts: {} } }
    );

    this.setupHandlers();
  }

  private setupHandlers(): void {
    // List available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [searchToolDefinition],
    }));

    // List available prompts
    this.server.setRequestHandler(ListPromptsRequestSchema, async () => ({
      prompts: [findPromptDefinition, sessionsPromptDefinition, projectsPromptDefinition],
    }));

    // Handle tool calls
    this.server.setRequestHandler(CallToolRequestSchema, async (request): Promise<any> => {
      const { name, arguments: args = {} } = request.params;

      switch (name) {
        case 'search':
          return handleSearch(args as Record<string, unknown>);
        default:
          return {
            content: [{ type: 'text' as const, text: `Unknown tool: ${name}` }],
            isError: true,
          };
      }
    });

    // Handle prompt requests
    this.server.setRequestHandler(GetPromptRequestSchema, async (request): Promise<any> => {
      const { name, arguments: args = {} } = request.params;

      switch (name) {
        case 'find':
          return handleFind(args as Record<string, unknown>);
        case 'sessions':
          return handleSessions();
        case 'projects':
          return handleProjects();
        default:
          return {
            messages: [
              {
                role: 'user' as const,
                content: { type: 'text' as const, text: `Error: Unknown prompt: ${name}` },
              },
            ],
          };
      }
    });
  }

  async start(): Promise<void> {
    this.transport = new StdioServerTransport();
    await this.server.connect(this.transport);
    process.stderr.write('[search:mcp] server started\n');
  }

  async stop(): Promise<void> {
    if (!this.transport) return;
    try {
      await this.server.close();
    } catch {
      // Ignore errors during graceful shutdown
    }
    this.transport = null;
    process.stderr.write('[search:mcp] server stopped\n');
  }
}
