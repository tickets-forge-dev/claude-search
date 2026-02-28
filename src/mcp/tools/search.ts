import type { ToolResult } from '../types.js';
import { getAllSessions } from '../../core/scanner.js';
import { searchSessions } from '../../core/searcher.js';
import type { SearchMatch } from '../../core/types.js';

export const searchToolDefinition = {
  name: 'search',
  description:
    'Search across all Claude Code conversation sessions for matching text. Returns matches with project, session, timestamp, and context.',
  inputSchema: {
    type: 'object' as const,
    properties: {
      query: {
        type: 'string',
        description: 'The search query (text or regex pattern)',
      },
      project: {
        type: 'string',
        description: 'Optional project name or path fragment to filter by',
      },
      maxResults: {
        type: 'number',
        description: 'Maximum number of results to return (default: 50)',
      },
      regex: {
        type: 'boolean',
        description: 'Treat query as a regex pattern (default: false)',
      },
    },
    required: ['query'],
  },
};

export async function handleSearch(args: Record<string, unknown>): Promise<ToolResult> {
  const query = args['query'];

  if (!query || typeof query !== 'string' || query.trim() === '') {
    return {
      content: [{ type: 'text', text: 'Missing required argument: query' }],
      isError: true,
    };
  }

  const project = typeof args['project'] === 'string' ? args['project'] : undefined;
  const maxResults = typeof args['maxResults'] === 'number' ? args['maxResults'] : 50;
  const regex = typeof args['regex'] === 'boolean' ? args['regex'] : false;

  try {
    const sessions = await getAllSessions();

    if (sessions.length === 0) {
      return {
        content: [{ type: 'text', text: 'No Claude Code sessions found in ~/.claude/projects/' }],
      };
    }

    const matches = await searchSessions(sessions, {
      query: query.trim(),
      project,
      maxResults,
      regex,
    });

    if (matches.length === 0) {
      return {
        content: [{ type: 'text', text: `No matches found for "${query.trim()}"` }],
      };
    }

    const text = formatMatches(matches, query.trim());
    return {
      content: [{ type: 'text', text }],
    };
  } catch (err) {
    const message = (err as Error).message ?? String(err);
    return {
      content: [{ type: 'text', text: `Search error: ${message}` }],
      isError: true,
    };
  }
}

function formatMatches(matches: SearchMatch[], query: string): string {
  const lines: string[] = [];
  lines.push(`Found ${matches.length} match${matches.length === 1 ? '' : 'es'} for "${query}":\n`);

  for (const match of matches) {
    lines.push(`--- Match ---`);
    lines.push(`Project: ${match.project}`);
    lines.push(`Session: ${match.sessionId}`);
    lines.push(`Type: ${match.messageType}`);
    lines.push(`Line: ${match.lineNumber}`);
    lines.push(`Text: ${match.matchedText}`);
    lines.push('');
  }

  return lines.join('\n');
}
