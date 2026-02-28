---
description: Search all Claude Code sessions for matching text
argument-hint: <query>
allowed-tools: [mcp__search__search]
---

# Search Claude Code Sessions

Search all past Claude Code conversations for the given query.

## Arguments

The user wants to search for: $ARGUMENTS

## Instructions

1. Call the `search` MCP tool with the user's query
2. Present the results in a clear, readable format
3. If no results found, suggest trying different search terms
4. Group results by project when there are many matches
