import type { PromptResult } from '../types.js';
import { getAllSessions } from '../../core/scanner.js';
import { decodeProjectName } from '../../core/paths.js';

export const sessionsPromptDefinition = {
  name: 'sessions',
  description: 'List all Claude Code sessions with metadata (project, date, size).',
  arguments: [],
};

export async function handleSessions(): Promise<PromptResult> {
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

    const text = formatSessionList(sessions);
    return {
      messages: [{ role: 'user', content: { type: 'text', text } }],
    };
  } catch (err) {
    const message = (err as Error).message ?? String(err);
    return {
      messages: [
        {
          role: 'user',
          content: { type: 'text', text: `Error listing sessions: ${message}` },
        },
      ],
    };
  }
}

function formatSessionList(
  sessions: Array<{
    project: string;
    sessionId: string;
    modifiedAt: Date;
    sizeBytes: number;
  }>
): string {
  const lines: string[] = [];
  lines.push(`## Claude Code Sessions (${sessions.length} total)\n`);
  lines.push('| # | Project | Session ID | Last Modified | Size |');
  lines.push('|---|---------|-----------|---------------|------|');

  // Show up to 100 sessions
  const shown = sessions.slice(0, 100);
  for (let i = 0; i < shown.length; i++) {
    const s = shown[i];
    const project = decodeProjectName(s.project);
    // Shorten project path for display
    const shortProject = shortenPath(project);
    const date = s.modifiedAt.toISOString().slice(0, 16).replace('T', ' ');
    const size = formatSize(s.sizeBytes);
    const shortId = s.sessionId.slice(0, 8);
    lines.push(`| ${i + 1} | ${shortProject} | ${shortId}... | ${date} | ${size} |`);
  }

  if (sessions.length > 100) {
    lines.push(`\n...and ${sessions.length - 100} more sessions`);
  }

  return lines.join('\n');
}

function shortenPath(path: string): string {
  const parts = path.split('/');
  if (parts.length <= 3) return path;
  return '.../' + parts.slice(-2).join('/');
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
