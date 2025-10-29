/**
 * Production-ready logging utility
 * Provides structured logging with different levels
 */

export enum LogLevel {
  ERROR = 'error',
  WARN = 'warn',
  INFO = 'info',
  DEBUG = 'debug'
}

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  data?: any;
  service: string;
}

class Logger {
  private service: string;
  private isDevelopment: boolean;

  constructor(service: string) {
    this.service = service;
    this.isDevelopment = process.env.NODE_ENV === 'development';
  }

  private formatLog(level: LogLevel, message: string, data?: any): LogEntry {
    return {
      timestamp: new Date().toISOString(),
      level,
      message,
      data,
      service: this.service
    };
  }

  private shouldLog(level: LogLevel): boolean {
    if (this.isDevelopment) return true;
    
    // In production, only log warnings and errors
    return level === LogLevel.WARN || level === LogLevel.ERROR;
  }

  private log(level: LogLevel, message: string, data?: any): void {
    if (!this.shouldLog(level)) return;

    const logEntry = this.formatLog(level, message, data);
    
    if (this.isDevelopment) {
      // Pretty print for development
      const emoji = this.getEmoji(level);
      console.log(`${emoji} [${logEntry.timestamp}] ${logEntry.service}: ${message}`, data || '');
    } else {
      // JSON format for production
      console.log(JSON.stringify(logEntry));
    }
  }

  private getEmoji(level: LogLevel): string {
    switch (level) {
      case LogLevel.ERROR: return '❌';
      case LogLevel.WARN: return '⚠️';
      case LogLevel.INFO: return 'ℹ️';
      case LogLevel.DEBUG: return '🔍';
      default: return '📝';
    }
  }

  error(message: string, data?: any): void {
    this.log(LogLevel.ERROR, message, data);
  }

  warn(message: string, data?: any): void {
    this.log(LogLevel.WARN, message, data);
  }

  info(message: string, data?: any): void {
    this.log(LogLevel.INFO, message, data);
  }

  debug(message: string, data?: any): void {
    this.log(LogLevel.DEBUG, message, data);
  }
}

// Create logger instances for different services
export const authLogger = new Logger('AUTH');
export const dbLogger = new Logger('DATABASE');
export const apiLogger = new Logger('API');
export const socketLogger = new Logger('SOCKET');
export const appLogger = new Logger('APP');


