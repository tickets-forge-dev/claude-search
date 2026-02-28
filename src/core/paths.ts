import { homedir } from 'node:os';
import { join } from 'node:path';

/** Return the path to ~/.claude */
export function getClaudeDir(): string {
  return join(homedir(), '.claude');
}

/** Return the path to ~/.claude/projects */
export function getProjectsDir(): string {
  return join(getClaudeDir(), 'projects');
}

/**
 * Decode a Claude project folder name back to a human-readable path.
 * e.g. "C--users-barid-docs" → "C:/users/barid/docs"
 */
export function decodeProjectName(encoded: string): string {
  // Claude encodes paths by replacing path separators with hyphens
  // and prefixing drive letters with the letter followed by --
  // e.g. C:\users\barid\docs → C--users-barid-docs

  // Check for drive-letter prefix pattern: X--
  const driveMatch = encoded.match(/^([A-Za-z])--(.*)$/);
  if (driveMatch) {
    const drive = driveMatch[1].toUpperCase();
    const rest = driveMatch[2].replace(/-/g, '/');
    return `${drive}:/${rest}`;
  }

  // Unix-style paths: just replace hyphens with slashes
  return '/' + encoded.replace(/-/g, '/');
}

/**
 * Extract a session ID from a JSONL filename.
 * e.g. "abc123-def456.jsonl" → "abc123-def456"
 */
export function sessionIdFromFilename(filename: string): string {
  return filename.replace(/\.jsonl$/, '');
}
