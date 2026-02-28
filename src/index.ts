import { Command } from 'commander';
import { SearchMCPServer } from './mcp/server.js';
import { writeFile, readFile, cp, mkdir } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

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
    const __dirname = dirname(fileURLToPath(import.meta.url));
    const distPath = resolve(join(__dirname, '..', 'dist', 'index.js')).replace(/\\/g, '/');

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

// --- install-plugin command: copies plugin commands into ~/.claude/plugins ---
const installPluginCommand = new Command('install-plugin')
  .description('Install slash commands into Claude Code plugins directory')
  .action(async () => {
    const __dirname = dirname(fileURLToPath(import.meta.url));
    const pluginSrc = resolve(join(__dirname, '..', 'plugin'));
    const pluginDest = join(homedir(), '.claude', 'plugins', 'claude-search');

    await mkdir(pluginDest, { recursive: true });
    await cp(pluginSrc, pluginDest, { recursive: true });

    console.log(`Installed plugin to ${pluginDest}`);
    console.log('Commands available: /search, /search-sessions, /search-projects');
    console.log('Restart Claude Code to pick up the new commands.');
  });

program.addCommand(mcpCommand);
program.addCommand(installCommand);
program.addCommand(installPluginCommand);

program.parse();
