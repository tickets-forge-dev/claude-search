# Claude Search Plugin

Search across all your Claude Code conversation history.

## Commands

- `/search <query>` — Search all sessions for matching text
- `/search:sessions` — List all sessions with metadata
- `/search:projects` — List all projects with aggregate info

## Requirements

The `search` MCP server must be registered. Run from the Claude-Search project:

```bash
node dist/index.js install .
```

Or add to your `.mcp.json` manually:

```json
{
  "mcpServers": {
    "search": {
      "type": "stdio",
      "command": "node",
      "args": ["/path/to/claude-search/dist/index.js", "mcp"]
    }
  }
}
```
