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

// --- install-plugin command: copies plugin into Claude Code's marketplace plugins ---
const installPluginCommand = new Command('install-plugin')
  .description('Install slash commands into Claude Code plugins directory')
  .action(async () => {
    const __dirname = dirname(fileURLToPath(import.meta.url));
    const pluginSrc = resolve(join(__dirname, '..', 'plugin'));

    // Claude Code discovers plugins under ~/.claude/plugins/marketplaces/<marketplace>/plugins/<name>/
    const marketplaceName = 'forge-local';
    const marketplaceDir = join(homedir(), '.claude', 'plugins', 'marketplaces', marketplaceName);
    const pluginDest = join(marketplaceDir, 'plugins', 'claude-search');

    // Register the local marketplace if not already known
    const knownPath = join(homedir(), '.claude', 'plugins', 'known_marketplaces.json');
    try {
      let known: Record<string, unknown> = {};
      try {
        known = JSON.parse(await readFile(knownPath, 'utf-8'));
      } catch { /* first time */ }

      if (!known[marketplaceName]) {
        known[marketplaceName] = {
          source: { source: 'local', repo: 'local' },
          installLocation: marketplaceDir.replace(/\\/g, '\\\\'),
          lastUpdated: new Date().toISOString(),
        };
        await writeFile(knownPath, JSON.stringify(known, null, 2) + '\n');
      }
    } catch {
      // Non-fatal — plugin files will still be copied
    }

    await mkdir(pluginDest, { recursive: true });
    await cp(pluginSrc, pluginDest, { recursive: true });

    // Clean up old install location if it exists
    const oldDest = join(homedir(), '.claude', 'plugins', 'claude-search');
    try {
      const { rm } = await import('node:fs/promises');
      await rm(oldDest, { recursive: true, force: true });
    } catch {
      // ignore
    }

    console.log(`Installed plugin to ${pluginDest}`);
    console.log('Commands available: /search, /search-sessions, /search-projects');
    console.log('Restart Claude Code to pick up the new commands.');
  });

// --- setup command: runs both install + install-plugin in one step ---
const setupCommand = new Command('setup')
  .description('Register the MCP server and install slash commands (runs automatically on npm install)')
  .action(async () => {
    const __dirname = dirname(fileURLToPath(import.meta.url));

    // 1. Install MCP config to ~/.claude/.mcp.json
    const claudeDir = join(homedir(), '.claude');
    const mcpJsonPath = join(claudeDir, '.mcp.json');
    const distPath = resolve(join(__dirname, '..', 'dist', 'index.js')).replace(/\\/g, '/');

    const mcpConfig = {
      mcpServers: {
        search: {
          type: 'stdio' as const,
          command: 'node',
          args: [distPath, 'mcp'],
        },
      },
    };

    await mkdir(claudeDir, { recursive: true });

    let existing: Record<string, unknown> = {};
    try {
      const raw = await readFile(mcpJsonPath, 'utf-8');
      existing = JSON.parse(raw);
    } catch { /* doesn't exist yet */ }

    const merged = {
      ...existing,
      mcpServers: {
        ...(existing.mcpServers as Record<string, unknown> ?? {}),
        ...mcpConfig.mcpServers,
      },
    };

    await writeFile(mcpJsonPath, JSON.stringify(merged, null, 2) + '\n');
    console.log(`MCP server registered in ${mcpJsonPath}`);

    // 2. Install slash commands plugin
    const pluginSrc = resolve(join(__dirname, '..', 'plugin'));
    const marketplaceName = 'forge-local';
    const marketplaceDir = join(homedir(), '.claude', 'plugins', 'marketplaces', marketplaceName);
    const pluginDest = join(marketplaceDir, 'plugins', 'claude-search');

    const knownPath = join(homedir(), '.claude', 'plugins', 'known_marketplaces.json');
    try {
      let known: Record<string, unknown> = {};
      try {
        known = JSON.parse(await readFile(knownPath, 'utf-8'));
      } catch { /* first time */ }

      if (!known[marketplaceName]) {
        known[marketplaceName] = {
          source: { source: 'local', repo: 'local' },
          installLocation: marketplaceDir.replace(/\\/g, '\\\\'),
          lastUpdated: new Date().toISOString(),
        };
        await mkdir(join(homedir(), '.claude', 'plugins'), { recursive: true });
        await writeFile(knownPath, JSON.stringify(known, null, 2) + '\n');
      }
    } catch { /* non-fatal */ }

    await mkdir(pluginDest, { recursive: true });
    await cp(pluginSrc, pluginDest, { recursive: true });

    const oldDest = join(homedir(), '.claude', 'plugins', 'claude-search');
    try {
      const { rm } = await import('node:fs/promises');
      await rm(oldDest, { recursive: true, force: true });
    } catch { /* ignore */ }

    console.log(`Slash commands installed to ${pluginDest}`);
    console.log('Restart Claude Code to pick up changes.');
  });

program.addCommand(mcpCommand);
program.addCommand(installCommand);
program.addCommand(installPluginCommand);
program.addCommand(setupCommand);

program.parse();
