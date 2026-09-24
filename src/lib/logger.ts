// A small, dependency-free structured logger - guide Part 13.2: "Logs...
// timestamped, structured records of discrete events" and "Correlation
// ID... a unique identifier... passed through every service and log line
// it touches, so an engineer can pull every log line related to one
// specific customer request across the entire system, instantly."
//
// Deliberately minimal (JSON lines to stdout) rather than a full logging
// library - a real production deployment would ship these lines to the
// log aggregation tool from guide Part 13.2's tooling list (ELK/
// OpenSearch, or a cloud-native equivalent), which expects exactly this
// shape: structured, one JSON object per line, not free-text.

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogFields {
  correlationId?: string;
  [key: string]: unknown;
}

/** Pure formatting - exported separately so it's unit-testable without touching stdout. */
export function formatLogLine(level: LogLevel, message: string, fields: LogFields = {}): string {
  return JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    message,
    ...fields,
  });
}

function write(level: LogLevel, message: string, fields?: LogFields): void {
  const line = formatLogLine(level, message, fields);
  if (level === 'error' || level === 'warn') {
    console.error(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  debug: (message: string, fields?: LogFields) => write('debug', message, fields),
  info: (message: string, fields?: LogFields) => write('info', message, fields),
  warn: (message: string, fields?: LogFields) => write('warn', message, fields),
  error: (message: string, fields?: LogFields) => write('error', message, fields),
};
