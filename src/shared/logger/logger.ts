import pino from 'pino';
import { scrubSensitiveData } from './log-scrubber.js';

export interface Logger {
  info(msg: string, context?: Record<string, unknown>): void;
  warn(msg: string, context?: Record<string, unknown>): void;
  error(msg: string, context?: Record<string, unknown>): void;
  debug(msg: string, context?: Record<string, unknown>): void;
  child(bindings: Record<string, unknown>): Logger;
}

export function createLogger(options: { level: string; service: string }): Logger {
  const pinoLogger = pino({
    level: options.level,
    name: options.service,
    timestamp: pino.stdTimeFunctions.isoTime,
    formatters: {
      level(label) {
        return { level: label };
      },
    },
    transport:
      process.env['NODE_ENV'] === 'development'
        ? { target: 'pino-pretty', options: { colorize: true } }
        : undefined,
  });

  return wrapPinoLogger(pinoLogger);
}

function wrapPinoLogger(pinoLogger: pino.Logger): Logger {
  return {
    info(msg: string, context?: Record<string, unknown>): void {
      if (context) {
        pinoLogger.info(scrubSensitiveData(context), msg);
      } else {
        pinoLogger.info(msg);
      }
    },
    warn(msg: string, context?: Record<string, unknown>): void {
      if (context) {
        pinoLogger.warn(scrubSensitiveData(context), msg);
      } else {
        pinoLogger.warn(msg);
      }
    },
    error(msg: string, context?: Record<string, unknown>): void {
      if (context) {
        pinoLogger.error(scrubSensitiveData(context), msg);
      } else {
        pinoLogger.error(msg);
      }
    },
    debug(msg: string, context?: Record<string, unknown>): void {
      if (context) {
        pinoLogger.debug(scrubSensitiveData(context), msg);
      } else {
        pinoLogger.debug(msg);
      }
    },
    child(bindings: Record<string, unknown>): Logger {
      return wrapPinoLogger(pinoLogger.child(scrubSensitiveData(bindings)));
    },
  };
}
