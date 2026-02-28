import { homedir } from 'node:os';
import { join } from 'node:path';
import { existsSync } from 'node:fs';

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
 *
 * Claude Code encodes project paths as folder names by replacing path
 * separators with hyphens:
 *   Windows: C:\Users\barid\docs  → C--Users-barid-docs
 *   macOS:   /Users/barid/docs    → -Users-barid-docs
 *   Linux:   /home/barid/docs     → -home-barid-docs
 *
 * Since the encoding is lossy (hyphens in original paths become indistinguishable
 * from path separators), we walk left-to-right and check the filesystem to
 * disambiguate. Falls back to treating each hyphen as a separator.
 */
export function decodeProjectName(encoded: string): string {
  // Windows: drive-letter prefix X--
  const driveMatch = encoded.match(/^([A-Za-z])--(.*)$/);
  if (driveMatch) {
    const drive = driveMatch[1].toUpperCase();
    return resolveHyphens(driveMatch[2], `${drive}:/`);
  }

  // Unix (macOS / Linux): leading hyphen represents root /
  // e.g. -Users-barid-project or -home-barid-project
  if (encoded.startsWith('-')) {
    return resolveHyphens(encoded.slice(1), '/');
  }

  // Fallback: no drive letter, no leading hyphen — treat as relative / root
  return resolveHyphens(encoded, '/');
}

/**
 * Try to resolve ambiguous hyphens by checking the filesystem.
 * Walks segments left-to-right, at each hyphen checking if joining with hyphen
 * produces an existing directory before splitting into a new path segment.
 */
function resolveHyphens(encoded: string, prefix: string): string {
  const parts = encoded.split('-');
  if (parts.length <= 1) return prefix + encoded;

  // Filter out empty segments (from consecutive hyphens)
  const filtered = parts.filter((p) => p.length > 0);
  if (filtered.length === 0) return prefix;

  // Build path greedily: accumulate segments, preferring hyphen-joined
  // names when they exist on the filesystem
  let currentPath = prefix;
  let currentSegment = filtered[0];

  for (let i = 1; i < filtered.length; i++) {
    const withHyphen = currentSegment + '-' + filtered[i];
    const withHyphenPath = currentPath + withHyphen;

    // Check if keeping the hyphen leads to an existing directory
    if (existsSync(withHyphenPath)) {
      currentSegment = withHyphen;
    } else {
      // Split: commit current segment as a directory, start new segment
      currentPath = currentPath + currentSegment + '/';
      currentSegment = filtered[i];
    }
  }

  return currentPath + currentSegment;
}

/**
 * Extract a session ID from a JSONL filename.
 * e.g. "abc123-def456.jsonl" → "abc123-def456"
 */
export function sessionIdFromFilename(filename: string): string {
  return filename.replace(/\.jsonl$/, '');
}
