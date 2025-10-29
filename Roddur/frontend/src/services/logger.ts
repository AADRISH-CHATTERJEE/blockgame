/**
 * Frontend Logger
 * 
 * Simple logging utility for the frontend
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

class Logger {
  private service: string;

  constructor(service: string) {
    this.service = service;
  }

  private log(level: LogLevel, message: string, meta?: any): void {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] [${this.service}] ${level.toUpperCase()}: ${message}`;
    
    if (meta) {
      console[level](logMessage, meta);
    } else {
      console[level](logMessage);
    }
  }

  debug(message: string, meta?: any): void {
    this.log('debug', message, meta);
  }

  info(message: string, meta?: any): void {
    this.log('info', message, meta);
  }

  warn(message: string, meta?: any): void {
    this.log('warn', message, meta);
  }

  error(message: string, meta?: any): void {
    this.log('error', message, meta);
  }
}

export const socketLogger = new Logger('SOCKET');
export const gameLogger = new Logger('GAME');
export const apiLogger = new Logger('API');
export const appLogger = new Logger('APP');
