import type { SearchMatch, SessionInfo } from './types.js';
import { parseJsonlFile } from './parser.js';
import { extractSearchableSegments } from './extractor.js';
import { decodeProjectName } from './paths.js';

export interface SearchOptions {
  query: string;
  regex?: boolean;
  maxResults?: number;
  project?: string;
}

/**
 * Create a text matcher function from search options.
 */
function createMatcher(opts: SearchOptions): (text: string) => { matched: boolean; excerpt: string } {
  if (opts.regex) {
    let re: RegExp;
    try {
      re = new RegExp(opts.query, 'gi');
    } catch {
      // Fall back to literal match if regex is invalid
      const lower = opts.query.toLowerCase();
      return (text: string) => {
        const idx = text.toLowerCase().indexOf(lower);
        if (idx === -1) return { matched: false, excerpt: '' };
        return { matched: true, excerpt: extractExcerpt(text, idx, opts.query.length) };
      };
    }

    return (text: string) => {
      re.lastIndex = 0;
      const match = re.exec(text);
      if (!match) return { matched: false, excerpt: '' };
      return { matched: true, excerpt: extractExcerpt(text, match.index, match[0].length) };
    };
  }

  // Case-insensitive literal search
  const lower = opts.query.toLowerCase();
  return (text: string) => {
    const idx = text.toLowerCase().indexOf(lower);
    if (idx === -1) return { matched: false, excerpt: '' };
    return { matched: true, excerpt: extractExcerpt(text, idx, opts.query.length) };
  };
}

/**
 * Extract a context excerpt around a match position.
 */
function extractExcerpt(text: string, matchIndex: number, matchLength: number): string {
  const contextChars = 80;
  const start = Math.max(0, matchIndex - contextChars);
  const end = Math.min(text.length, matchIndex + matchLength + contextChars);

  let excerpt = text.slice(start, end);

  // Clean up newlines for display
  excerpt = excerpt.replace(/\n/g, ' ').replace(/\s+/g, ' ');

  if (start > 0) excerpt = '...' + excerpt;
  if (end < text.length) excerpt = excerpt + '...';

  return excerpt;
}

/**
 * Search across sessions for matching text.
 */
export async function searchSessions(
  sessions: SessionInfo[],
  opts: SearchOptions
): Promise<SearchMatch[]> {
  const matcher = createMatcher(opts);
  const maxResults = opts.maxResults ?? 50;
  const matches: SearchMatch[] = [];

  // Filter sessions by project if specified
  let filteredSessions = sessions;
  if (opts.project) {
    const projectLower = opts.project.toLowerCase();
    filteredSessions = sessions.filter(
      (s) =>
        s.project.toLowerCase().includes(projectLower) ||
        decodeProjectName(s.project).toLowerCase().includes(projectLower)
    );
  }

  for (const session of filteredSessions) {
    if (matches.length >= maxResults) break;

    try {
      for await (const { lineNumber, message } of parseJsonlFile(session.filePath)) {
        if (matches.length >= maxResults) break;

        const segments = extractSearchableSegments(message);
        for (const segment of segments) {
          if (matches.length >= maxResults) break;

          const result = matcher(segment.text);
          if (result.matched) {
            matches.push({
              project: decodeProjectName(session.project),
              sessionFile: session.sessionId,
              sessionId: session.sessionId,
              timestamp: message.timestamp ?? session.modifiedAt.toISOString(),
              lineNumber,
              messageType: segment.type,
              matchedText: result.excerpt,
              context: result.excerpt,
            });
            // Only one match per message to avoid flooding
            break;
          }
        }
      }
    } catch {
      // Skip files we can't read
    }
  }

  return matches;
}
