import type { PromptResult } from '../types.js';
import { getAllSessions } from '../../core/scanner.js';
import { searchSessions } from '../../core/searcher.js';
import type { SearchMatch } from '../../core/types.js';

export const findPromptDefinition = {
  name: 'find',
  description: 'Search all Claude Code sessions for a query string or regex pattern.',
  arguments: [
    {
      name: 'query',
      description: 'The text or regex pattern to search for',
      required: true,
    },
  ],
};

export async function handleFind(args: Record<string, unknown>): Promise<PromptResult> {
  const rawQuery = args.query;

  if (typeof rawQuery !== 'string' || rawQuery.trim() === '') {
    return {
      messages: [
        {
          role: 'user',
          content: { type: 'text', text: 'Error: Missing required argument: query' },
        },
      ],
    };
  }

  const query = rawQuery.trim();

  try {
    const sessions = await getAllSessions();

    if (sessions.length === 0) {
      return {
        messages: [
          {
            role: 'user',
            content: { type: 'text', text: 'No Claude Code sessions found in ~/.claude/projects/' },
          },
        ],
      };
    }

    const matches = await searchSessions(sessions, { query, maxResults: 30 });

    if (matches.length === 0) {
      return {
        messages: [
          {
            role: 'user',
            content: { type: 'text', text: `No matches found for "${query}"` },
          },
        ],
      };
    }

    const text = formatFindResults(matches, query);
    return {
      messages: [{ role: 'user', content: { type: 'text', text } }],
    };
  } catch (err) {
    const message = (err as Error).message ?? String(err);
    return {
      messages: [
        {
          role: 'user',
          content: { type: 'text', text: `Error searching sessions: ${message}` },
        },
      ],
    };
  }
}

function formatFindResults(matches: SearchMatch[], query: string): string {
  const lines: string[] = [];
  lines.push(`## Search Results for "${query}"\n`);
  lines.push(`Found ${matches.length} match${matches.length === 1 ? '' : 'es'}:\n`);

  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    lines.push(`### ${i + 1}. ${m.project}`);
    lines.push(`- **Session**: ${m.sessionId}`);
    lines.push(`- **Type**: ${m.messageType} (line ${m.lineNumber})`);
    lines.push(`- **Text**: ${m.matchedText}`);
    lines.push('');
  }

  return lines.join('\n');
}
