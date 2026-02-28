import type { SessionMessage, ContentBlock } from './types.js';

interface Segment {
  type: string;
  text: string;
}

/**
 * Extract all searchable text segments from a session message.
 * Returns an array of { type, text } pairs describing what was extracted.
 */
export function extractSearchableSegments(msg: SessionMessage): Segment[] {
  const segments: Segment[] = [];

  // Direct content string (user messages often have this)
  if (typeof msg.content === 'string' && msg.content) {
    segments.push({ type: msg.role ?? msg.type ?? 'message', text: msg.content });
  }

  // Content array (assistant responses, tool results)
  if (Array.isArray(msg.content)) {
    extractFromContentBlocks(msg.content, msg.role ?? msg.type ?? 'message', segments);
  }

  // Nested message object (API response format)
  if (msg.message) {
    if (typeof msg.message.content === 'string' && msg.message.content) {
      segments.push({ type: msg.message.role ?? 'message', text: msg.message.content });
    }
    if (Array.isArray(msg.message.content)) {
      extractFromContentBlocks(msg.message.content, msg.message.role ?? 'message', segments);
    }
  }

  // Progress events
  if (msg.progress) {
    segments.push({ type: 'progress', text: msg.progress });
  }

  // Tool name fields
  if (msg.toolName) {
    segments.push({ type: 'tool_name', text: msg.toolName });
  }
  if (msg.tool_name) {
    segments.push({ type: 'tool_name', text: msg.tool_name });
  }

  return segments;
}

function extractFromContentBlocks(blocks: ContentBlock[], parentType: string, segments: Segment[]): void {
  for (const block of blocks) {
    if (!block || typeof block !== 'object') continue;

    switch (block.type) {
      case 'text':
        if ('text' in block && typeof block.text === 'string') {
          segments.push({ type: parentType, text: block.text });
        }
        break;

      case 'tool_use':
        if ('name' in block && typeof block.name === 'string') {
          segments.push({ type: 'tool_call', text: block.name });
        }
        if ('input' in block && block.input) {
          const inputStr = stringifyInput(block.input);
          if (inputStr) {
            segments.push({ type: 'tool_input', text: inputStr });
          }
        }
        break;

      case 'tool_result':
        if ('content' in block) {
          if (typeof block.content === 'string') {
            segments.push({ type: 'tool_result', text: block.content });
          } else if (Array.isArray(block.content)) {
            for (const item of block.content) {
              if (item && typeof item === 'object' && 'text' in item && typeof item.text === 'string') {
                segments.push({ type: 'tool_result', text: item.text });
              }
            }
          }
        }
        break;

      default:
        // Try to extract any text-like fields from unknown block types
        if ('text' in block && typeof (block as Record<string, unknown>).text === 'string') {
          segments.push({ type: parentType, text: (block as Record<string, unknown>).text as string });
        }
        break;
    }
  }
}

function stringifyInput(input: unknown): string {
  if (typeof input === 'string') return input;
  if (!input || typeof input !== 'object') return '';

  // Extract common fields that are likely searchable
  const obj = input as Record<string, unknown>;
  const parts: string[] = [];

  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      parts.push(value);
    }
  }

  return parts.join(' ');
}
