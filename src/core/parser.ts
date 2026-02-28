import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import type { SessionMessage } from './types.js';

/**
 * Parse a JSONL file line by line, yielding (lineNumber, message) pairs.
 * Silently skips malformed lines.
 */
export async function* parseJsonlFile(
  filePath: string
): AsyncGenerator<{ lineNumber: number; message: SessionMessage }> {
  const stream = createReadStream(filePath, { encoding: 'utf-8' });
  const rl = createInterface({ input: stream, crlfDelay: Infinity });

  let lineNumber = 0;
  for await (const line of rl) {
    lineNumber++;
    const trimmed = line.trim();
    if (!trimmed) continue;

    try {
      const parsed = JSON.parse(trimmed) as SessionMessage;
      yield { lineNumber, message: parsed };
    } catch {
      // Skip malformed JSON lines
    }
  }
}
