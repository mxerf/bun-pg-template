import { env } from "./env";

type LogLevel = "info" | "warn" | "error" | "debug";

interface LogEntry {
  level: LogLevel;
  msg: string;
  requestId?: string;
  [key: string]: unknown;
}

function formatLog(entry: LogEntry): string {
  if (env.NODE_ENV === "production") {
    return JSON.stringify({ ts: new Date().toISOString(), ...entry });
  }

  const { level, msg, requestId, ...rest } = entry;
  const rid = requestId ? ` [${requestId}]` : "";
  const extra = Object.keys(rest).length ? ` ${JSON.stringify(rest)}` : "";
  return `${level.toUpperCase()}${rid} ${msg}${extra}`;
}

function log(level: LogLevel, msg: string, extra?: Record<string, unknown>) {
  const entry: LogEntry = { level, msg, ...extra };
  const formatted = formatLog(entry);

  if (level === "error") {
    console.error(formatted);
  } else if (level === "warn") {
    console.warn(formatted);
  } else {
    console.log(formatted);
  }
}

export const logger = {
  info: (msg: string, extra?: Record<string, unknown>) =>
    log("info", msg, extra),
  warn: (msg: string, extra?: Record<string, unknown>) =>
    log("warn", msg, extra),
  error: (msg: string, extra?: Record<string, unknown>) =>
    log("error", msg, extra),
  debug: (msg: string, extra?: Record<string, unknown>) => {
    if (env.NODE_ENV !== "production") log("debug", msg, extra);
  },
};
