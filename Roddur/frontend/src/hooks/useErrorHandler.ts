/**
 * useErrorHandler Hook
 * 
 * Centralized error handling hook for consistent error management
 */

import { useCallback, useState } from 'react';
import { ApiError } from '../services/apiService';
import { appLogger } from '../services/logger';
import { ERROR_MESSAGES } from '../../../shared/constants';

// ===== ERROR TYPES =====
export interface AppError {
  id: string;
  message: string;
  type: 'network' | 'validation' | 'auth' | 'server' | 'unknown';
  timestamp: Date;
  details?: any;
  retryable: boolean;
}

export interface ErrorHandlerOptions {
  showToast?: boolean;
  logError?: boolean;
  retryable?: boolean;
  fallbackMessage?: string;
  type?: 'network' | 'validation' | 'auth' | 'server' | 'unknown';
}

// ===== ERROR HANDLER HOOK =====
export const useErrorHandler = () => {
  const [errors, setErrors] = useState<AppError[]>([]);
  const [isHandlingError, setIsHandlingError] = useState(false);

  /**
   * Create error object from various error types
   */
  const createError = useCallback((
    error: unknown,
    options: ErrorHandlerOptions = {}
  ): AppError => {
    const {
      logError = true,
      retryable = false,
      fallbackMessage = 'An unexpected error occurred'
    } = options;

    const errorId = `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const timestamp = new Date();

    let message = fallbackMessage;
    let type: AppError['type'] = 'unknown';
    let details: any = undefined;

    if (error instanceof ApiError) {
      message = error.message;
      type = getErrorTypeFromStatus(error.status);
      details = {
        status: error.status,
        statusText: error.statusText,
        data: error.data,
      };
    } else if (error instanceof Error) {
      message = error.message;
      type = getErrorTypeFromMessage(error.message);
      details = {
        stack: error.stack,
        name: error.name,
      };
    } else if (typeof error === 'string') {
      message = error;
      type = 'unknown';
    } else {
      details = error;
    }

    const appError: AppError = {
      id: errorId,
      message,
      type,
      timestamp,
      details,
      retryable,
    };

    if (logError) {
      appLogger.error('Error handled', {
        errorId,
        message,
        type,
        details,
        retryable,
      });
    }

    return appError;
  }, []);

  /**
   * Determine error type from HTTP status code
   */
  const getErrorTypeFromStatus = useCallback((status: number): AppError['type'] => {
    if (status === 0) return 'network';
    if (status >= 400 && status < 500) return 'validation';
    if (status === 401 || status === 403) return 'auth';
    if (status >= 500) return 'server';
    return 'unknown';
  }, []);

  /**
   * Determine error type from error message
   */
  const getErrorTypeFromMessage = useCallback((message: string): AppError['type'] => {
    const lowerMessage = message.toLowerCase();
    
    if (lowerMessage.includes('network') || lowerMessage.includes('fetch')) {
      return 'network';
    }
    if (lowerMessage.includes('auth') || lowerMessage.includes('unauthorized')) {
      return 'auth';
    }
    if (lowerMessage.includes('validation') || lowerMessage.includes('invalid')) {
      return 'validation';
    }
    if (lowerMessage.includes('server') || lowerMessage.includes('internal')) {
      return 'server';
    }
    
    return 'unknown';
  }, []);

  /**
   * Get user-friendly error message
   */
  const getUserFriendlyMessage = useCallback((error: AppError): string => {
    switch (error.type) {
      case 'network':
        return ERROR_MESSAGES.NETWORK_ERROR;
      case 'auth':
        return ERROR_MESSAGES.AUTHENTICATION_REQUIRED;
      case 'validation':
        return error.message || 'Invalid input provided';
      case 'server':
        return 'Server error. Please try again later.';
      default:
        return error.message || 'An unexpected error occurred';
    }
  }, []);

  /**
   * Handle error with options
   */
  const handleError = useCallback((
    error: unknown,
    options: ErrorHandlerOptions = {}
  ): AppError => {
    setIsHandlingError(true);

    try {
      const appError = createError(error, options);
      
      // Add to errors list
      setErrors(prev => [...prev, appError]);

      // Show toast if enabled
      if (options.showToast !== false) {
        // This would integrate with a toast notification system
        console.warn('Error occurred:', getUserFriendlyMessage(appError));
      }

      return appError;
    } finally {
      setIsHandlingError(false);
    }
  }, [createError, getUserFriendlyMessage]);

  /**
   * Handle API error specifically
   */
  const handleApiError = useCallback((
    error: ApiError,
    options: ErrorHandlerOptions = {}
  ): AppError => {
    const retryable = error.status >= 500 || error.status === 0;
    
    return handleError(error, {
      ...options,
      retryable,
    });
  }, [handleError]);

  /**
   * Handle network error
   */
  const handleNetworkError = useCallback((
    error: unknown,
    options: ErrorHandlerOptions = {}
  ): AppError => {
    return handleError(error, {
      ...options,
      type: 'network',
      retryable: true,
    });
  }, [handleError]);

  /**
   * Handle validation error
   */
  const handleValidationError = useCallback((
    error: unknown,
    options: ErrorHandlerOptions = {}
  ): AppError => {
    return handleError(error, {
      ...options,
      type: 'validation',
      retryable: false,
    });
  }, [handleError]);

  /**
   * Clear specific error
   */
  const clearError = useCallback((errorId: string) => {
    setErrors(prev => prev.filter(error => error.id !== errorId));
  }, []);

  /**
   * Clear all errors
   */
  const clearAllErrors = useCallback(() => {
    setErrors([]);
  }, []);

  /**
   * Get errors by type
   */
  const getErrorsByType = useCallback((type: AppError['type']) => {
    return errors.filter(error => error.type === type);
  }, [errors]);

  /**
   * Get retryable errors
   */
  const getRetryableErrors = useCallback(() => {
    return errors.filter(error => error.retryable);
  }, [errors]);

  /**
   * Get latest error
   */
  const getLatestError = useCallback(() => {
    return errors.length > 0 ? errors[errors.length - 1] : null;
  }, [errors]);

  /**
   * Check if there are any errors
   */
  const hasErrors = errors.length > 0;

  /**
   * Check if there are errors of specific type
   */
  const hasErrorType = useCallback((type: AppError['type']) => {
    return errors.some(error => error.type === type);
  }, [errors]);

  return {
    // State
    errors,
    isHandlingError,
    hasErrors,
    
    // Error handling methods
    handleError,
    handleApiError,
    handleNetworkError,
    handleValidationError,
    
    // Error management methods
    clearError,
    clearAllErrors,
    getErrorsByType,
    getRetryableErrors,
    getLatestError,
    hasErrorType,
    
    // Utility methods
    createError,
    getUserFriendlyMessage,
  };
};

export default useErrorHandler;
