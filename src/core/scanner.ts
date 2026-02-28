import { readdir, stat } from 'node:fs/promises';
import { join, basename } from 'node:path';
import { getProjectsDir, decodeProjectName, sessionIdFromFilename } from './paths.js';
import type { SessionInfo, ProjectInfo } from './types.js';

/**
 * Walk all session JSONL files across all projects.
 * Yields SessionInfo objects sorted by modification time (newest first).
 */
export async function getAllSessions(): Promise<SessionInfo[]> {
  const projectsDir = getProjectsDir();
  const sessions: SessionInfo[] = [];

  let projectDirs: string[];
  try {
    projectDirs = await readdir(projectsDir);
  } catch {
    return [];
  }

  for (const projectName of projectDirs) {
    const projectPath = join(projectsDir, projectName);

    let projectStat;
    try {
      projectStat = await stat(projectPath);
    } catch {
      continue;
    }
    if (!projectStat.isDirectory()) continue;

    let files: string[];
    try {
      files = await readdir(projectPath);
    } catch {
      continue;
    }

    for (const file of files) {
      if (!file.endsWith('.jsonl')) continue;

      const filePath = join(projectPath, file);
      let fileStat;
      try {
        fileStat = await stat(filePath);
      } catch {
        continue;
      }

      sessions.push({
        project: projectName,
        sessionId: sessionIdFromFilename(file),
        filePath,
        modifiedAt: fileStat.mtime,
        sizeBytes: fileStat.size,
      });
    }
  }

  // Sort newest first
  sessions.sort((a, b) => b.modifiedAt.getTime() - a.modifiedAt.getTime());
  return sessions;
}

/**
 * Get aggregate project info from all discovered sessions.
 */
export async function getAllProjects(): Promise<ProjectInfo[]> {
  const sessions = await getAllSessions();
  const projectMap = new Map<string, ProjectInfo>();

  for (const session of sessions) {
    let project = projectMap.get(session.project);
    if (!project) {
      project = {
        name: session.project,
        decodedPath: decodeProjectName(session.project),
        sessionCount: 0,
        totalSizeBytes: 0,
        lastModified: session.modifiedAt,
      };
      projectMap.set(session.project, project);
    }

    project.sessionCount++;
    project.totalSizeBytes += session.sizeBytes;
    if (session.modifiedAt > project.lastModified) {
      project.lastModified = session.modifiedAt;
    }
  }

  const projects = Array.from(projectMap.values());
  projects.sort((a, b) => b.lastModified.getTime() - a.lastModified.getTime());
  return projects;
}

/**
 * Get sessions for a specific project name.
 */
export async function getSessionsForProject(projectName: string): Promise<SessionInfo[]> {
  const all = await getAllSessions();
  return all.filter((s) => s.project === projectName);
}
