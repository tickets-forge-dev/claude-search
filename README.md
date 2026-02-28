# Claude Search

An open-source MCP server that lets you search across all your Claude Code conversation history. Indexes your local `~/.claude/` session data and exposes it through MCP tools and slash commands.

Works on Windows, macOS, and Linux.

## Install

### From npm

```bash
npm install -g @anthropic-forge/claude-search
```

Then register the MCP server and slash commands:

```bash
claude-search install ~/.claude    # register MCP server globally
claude-search install-plugin       # install /search slash commands
```

Restart Claude Code to pick up the changes.

### With npx (no install)

```bash
npx @anthropic-forge/claude-search install ~/.claude
npx @anthropic-forge/claude-search install-plugin
```

### From source

```bash
git clone https://github.com/anthropic-forge/claude-search.git
cd claude-search
npm install
npm run build
node dist/index.js install ~/.claude
node dist/index.js install-plugin
```

## Usage

Once registered, use these slash commands inside Claude Code:

```
/search motorcycle trip        # search all sessions for text
/search-sessions               # list all sessions with metadata
/search-projects               # list all projects with aggregate info
```

The MCP prompts are also available:

```
/search:find motorcycle trip   # MCP prompt: search all sessions
/search:sessions               # MCP prompt: list sessions
/search:projects               # MCP prompt: list projects
```

Claude can also call the `search` tool directly during conversation to look up past context.

## CLI Reference

```
claude-search mcp              # start MCP server (stdio transport)
claude-search install [dir]    # write .mcp.json to a directory (default: cwd)
claude-search install-plugin   # install slash commands to ~/.claude/plugins/
```

## How it works

Claude Code stores all conversation data locally in `~/.claude/projects/` as JSONL files. Claude Search walks these files and extracts searchable text from every message type — user messages, assistant responses, tool calls, tool results, and progress events.

Searches are streamed line-by-line so memory usage stays low even with large histories.

## Project structure

```
src/
  index.ts                  # CLI entry: mcp, install, install-plugin
  core/
    types.ts                # Session data interfaces
    paths.ts                # ~/.claude path resolution + project name decoding
    scanner.ts              # Discover projects and session files
    parser.ts               # Stream JSONL line by line
    extractor.ts            # Extract searchable text from all message types
    searcher.ts             # Text/regex matching with context excerpts
  mcp/
    server.ts               # MCP server (stdio transport)
    types.ts                # ToolResult, PromptResult types
    tools/
      search.ts             # search tool (programmatic, used by Claude)
    prompts/
      find.ts               # /search:find <query>
      sessions.ts           # /search:sessions
      projects.ts           # /search:projects
plugin/
  commands/
    search.md               # /search slash command
    search-sessions.md      # /search-sessions slash command
    search-projects.md      # /search-projects slash command
```

## License

MIT
