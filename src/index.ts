import { Command } from 'commander';
import { SearchMCPServer } from './mcp/server.js';
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const program = new Command();

program
  .name('claude-search')
  .description('Search across Claude Code conversation sessions')
  .version('1.0.0');

// --- mcp command: starts the MCP server ---
const mcpCommand = new Command('mcp')
  .description('Start the MCP server (stdio transport)')
  .action(async () => {
    const server = new SearchMCPServer();

    process.on('SIGINT', async () => {
      await server.stop();
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      await server.stop();
      process.exit(0);
    });

    await server.start();
  });

// --- install command: writes .mcp.json to a target directory ---
const installCommand = new Command('install')
  .description('Install the MCP server configuration into a project directory')
  .argument('[dir]', 'Target directory (defaults to current directory)', '.')
  .action(async (dir: string) => {
    const targetDir = resolve(dir);
    const mcpJsonPath = join(targetDir, '.mcp.json');
    const distPath = resolve(join(import.meta.dirname, '..', 'dist', 'index.js')).replace(/\\/g, '/');

    const mcpConfig = {
      mcpServers: {
        search: {
          type: 'stdio',
          command: 'node',
          args: [distPath, 'mcp'],
        },
      },
    };

    // Merge with existing .mcp.json if present
    let existing: Record<string, unknown> = {};
    try {
      const raw = await readFile(mcpJsonPath, 'utf-8');
      existing = JSON.parse(raw);
    } catch {
      // File doesn't exist or isn't valid JSON
    }

    const merged = {
      ...existing,
      mcpServers: {
        ...(existing.mcpServers as Record<string, unknown> ?? {}),
        ...mcpConfig.mcpServers,
      },
    };

    await writeFile(mcpJsonPath, JSON.stringify(merged, null, 2) + '\n');
    console.log(`Wrote MCP config to ${mcpJsonPath}`);
    console.log('Restart Claude Code to pick up the new MCP server.');
  });

program.addCommand(mcpCommand);
program.addCommand(installCommand);

program.parse();
