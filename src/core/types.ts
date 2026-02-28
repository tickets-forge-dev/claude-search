/** A single content block inside a Claude message */
export interface TextBlock {
  type: 'text';
  text: string;
}

export interface ToolUseBlock {
  type: 'tool_use';
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export interface ToolResultBlock {
  type: 'tool_result';
  tool_use_id: string;
  content: string | Array<{ type: string; text?: string }>;
}

export type ContentBlock = TextBlock | ToolUseBlock | ToolResultBlock | Record<string, unknown>;

/** A single message in a JSONL session file */
export interface SessionMessage {
  type: string;
  role?: 'user' | 'assistant';
  content?: string | ContentBlock[];
  message?: {
    role?: string;
    content?: string | ContentBlock[];
    model?: string;
    usage?: Record<string, number>;
  };
  timestamp?: string;
  /** subagent / tool metadata */
  toolName?: string;
  tool_name?: string;
  /** progress events */
  progress?: string;
}

/** A search hit within a session */
export interface SearchMatch {
  project: string;
  sessionFile: string;
  sessionId: string;
  timestamp: string;
  lineNumber: number;
  messageType: string;
  matchedText: string;
  context: string;
}

/** Info about a single session file */
export interface SessionInfo {
  project: string;
  sessionId: string;
  filePath: string;
  modifiedAt: Date;
  sizeBytes: number;
}

/** Aggregate info about a project */
export interface ProjectInfo {
  name: string;
  decodedPath: string;
  sessionCount: number;
  totalSizeBytes: number;
  lastModified: Date;
}
