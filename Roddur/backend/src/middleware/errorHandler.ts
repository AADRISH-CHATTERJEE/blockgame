import { Request, Response, NextFunction } from 'express';
import { appLogger } from '../utils/logger';
import { handleError, createErrorResponse, AppError } from '../utils/errorHandler';

/**
 * Global error handling middleware
 * Catches all errors and returns standardized responses
 */
export function globalErrorHandler(
  error: any,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // Log the error
  appLogger.error('Unhandled error', {
    error: error.message,
    stack: error.stack,
    url: req.url,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    userId: (req as any).user?.id
  });

  // Handle different error types
  if (error instanceof AppError) {
    // Our custom application errors
    res.status(error.statusCode).json(handleError(error));
  } else if (error.name === 'ValidationError') {
    // Mongoose validation errors (if using Mongoose)
    res.status(400).json(createErrorResponse(
      'Validation failed',
      400,
      'VALIDATION_ERROR',
      error.details
    ));
  } else if (error.name === 'CastError') {
    // Mongoose cast errors (if using Mongoose)
    res.status(400).json(createErrorResponse(
      'Invalid data format',
      400,
      'INVALID_FORMAT'
    ));
  } else if (error.name === 'JsonWebTokenError') {
    // JWT errors (if using JWT)
    res.status(401).json(createErrorResponse(
      'Invalid token',
      401,
      'INVALID_TOKEN'
    ));
  } else if (error.name === 'TokenExpiredError') {
    // JWT expiration errors (if using JWT)
    res.status(401).json(createErrorResponse(
      'Token expired',
      401,
      'TOKEN_EXPIRED'
    ));
  } else if (error.code === 'ECONNREFUSED') {
    // Database connection errors
    res.status(503).json(createErrorResponse(
      'Service temporarily unavailable',
      503,
      'SERVICE_UNAVAILABLE'
    ));
  } else if (error.code === 'ENOTFOUND') {
    // DNS resolution errors
    res.status(503).json(createErrorResponse(
      'Service temporarily unavailable',
      503,
      'SERVICE_UNAVAILABLE'
    ));
  } else if (error.type === 'entity.parse.failed') {
    // JSON parsing errors
    res.status(400).json(createErrorResponse(
      'Invalid JSON format',
      400,
      'INVALID_JSON'
    ));
  } else if (error.type === 'entity.too.large') {
    // Request too large
    res.status(413).json(createErrorResponse(
      'Request too large',
      413,
      'REQUEST_TOO_LARGE'
    ));
  } else {
    // Generic server error
    res.status(500).json(createErrorResponse(
      'Internal server error',
      500,
      'INTERNAL_ERROR'
    ));
  }
}

/**
 * 404 handler for unmatched routes
 */
export function notFoundHandler(req: Request, res: Response): void {
  appLogger.warn('Route not found', {
    url: req.url,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });

  res.status(404).json(createErrorResponse(
    'Route not found',
    404,
    'NOT_FOUND'
  ));
}

/**
 * Async error wrapper for route handlers
 * Catches async errors and passes them to error handler
 */
export function asyncHandler(fn: Function) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Request logging middleware
 */
export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    const logData = {
      method: req.method,
      url: req.url,
      status: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      userId: (req as any).user?.id
    };

    if (res.statusCode >= 400) {
      appLogger.warn('HTTP Request', logData);
    } else {
      appLogger.info('HTTP Request', logData);
    }
  });

  next();
}

/**
 * Rate limiting middleware with memory management
 */
interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const requestCounts = new Map<string, RateLimitEntry>();
let cleanupInterval: NodeJS.Timeout | null = null;

/**
 * Clean up expired rate limit entries
 */
function cleanupExpiredEntries(): void {
  const now = Date.now();
  const windowMs = 60000; // 1 minute window
  
  for (const [ip, data] of requestCounts.entries()) {
    if (data.resetTime < now - windowMs) {
      requestCounts.delete(ip);
    }
  }
}

/**
 * Start cleanup interval for rate limiter
 */
function startCleanupInterval(): void {
  if (cleanupInterval) return;
  
  cleanupInterval = setInterval(() => {
    cleanupExpiredEntries();
  }, 30000); // Clean up every 30 seconds
}

/**
 * Stop cleanup interval
 */
function stopCleanupInterval(): void {
  if (cleanupInterval) {
    clearInterval(cleanupInterval);
    cleanupInterval = null;
  }
}

export function rateLimiter(windowMs: number = 60000, maxRequests: number = 100) {
  // Start cleanup interval on first use
  startCleanupInterval();
  
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.ip || 'unknown';
    const now = Date.now();
    const windowStart = now - windowMs;

    // Clean up old entries (also do it on each request for immediate cleanup)
    cleanupExpiredEntries();

    // Get or create entry for this IP
    let data = requestCounts.get(key);
    if (!data || data.resetTime < windowStart) {
      data = { count: 0, resetTime: now + windowMs };
      requestCounts.set(key, data);
    }

    // Check if limit exceeded
    if (data.count >= maxRequests) {
      appLogger.warn('Rate limit exceeded', { 
        ip: key, 
        count: data.count, 
        limit: maxRequests,
        resetIn: Math.ceil((data.resetTime - now) / 1000)
      });
      res.status(429).json(createErrorResponse(
        'Too many requests',
        429,
        'RATE_LIMIT_EXCEEDED',
        { 
          retryAfter: Math.ceil((data.resetTime - now) / 1000),
          limit: maxRequests,
          window: windowMs / 1000
        }
      ));
      return;
    }

    // Increment counter
    data.count++;
    next();
  };
}

// Cleanup on process exit
process.on('exit', () => {
  stopCleanupInterval();
  requestCounts.clear();
});

process.on('SIGINT', () => {
  stopCleanupInterval();
  requestCounts.clear();
});

process.on('SIGTERM', () => {
  stopCleanupInterval();
  requestCounts.clear();
});
