import type { PromptResult } from '../types.js';
import { getAllProjects } from '../../core/scanner.js';

export const projectsPromptDefinition = {
  name: 'projects',
  description: 'List all Claude Code projects with aggregate session info.',
  arguments: [],
};

export async function handleProjects(): Promise<PromptResult> {
  try {
    const projects = await getAllProjects();

    if (projects.length === 0) {
      return {
        messages: [
          {
            role: 'user',
            content: { type: 'text', text: 'No Claude Code projects found in ~/.claude/projects/' },
          },
        ],
      };
    }

    const text = formatProjectList(projects);
    return {
      messages: [{ role: 'user', content: { type: 'text', text } }],
    };
  } catch (err) {
    const message = (err as Error).message ?? String(err);
    return {
      messages: [
        {
          role: 'user',
          content: { type: 'text', text: `Error listing projects: ${message}` },
        },
      ],
    };
  }
}

function formatProjectList(
  projects: Array<{
    name: string;
    decodedPath: string;
    sessionCount: number;
    totalSizeBytes: number;
    lastModified: Date;
  }>
): string {
  const lines: string[] = [];
  lines.push(`## Claude Code Projects (${projects.length} total)\n`);
  lines.push('| # | Project Path | Sessions | Total Size | Last Modified |');
  lines.push('|---|-------------|----------|-----------|---------------|');

  for (let i = 0; i < projects.length; i++) {
    const p = projects[i];
    const date = p.lastModified.toISOString().slice(0, 16).replace('T', ' ');
    const size = formatSize(p.totalSizeBytes);
    lines.push(`| ${i + 1} | ${p.decodedPath} | ${p.sessionCount} | ${size} | ${date} |`);
  }

  return lines.join('\n');
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
