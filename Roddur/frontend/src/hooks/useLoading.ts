/**
 * useLoading Hook
 * 
 * Centralized loading state management for async operations
 */

import { useState, useCallback, useRef } from 'react';
import { appLogger } from '../services/logger';

// ===== LOADING STATE TYPES =====
export interface LoadingState {
  isLoading: boolean;
  error: string | null;
  progress?: number;
  message?: string;
}

export interface LoadingOptions {
  initialMessage?: string;
  showProgress?: boolean;
  timeout?: number;
  onComplete?: () => void;
  onError?: (error: string) => void;
}

// ===== LOADING OPERATION =====
export interface LoadingOperation {
  id: string;
  name: string;
  state: LoadingState;
  startTime: Date;
  timeoutId?: number;
}

// ===== LOADING HOOK =====
export const useLoading = (options: LoadingOptions = {}) => {
  const {
    initialMessage = 'Loading...',
    showProgress = false,
    timeout = 30000, // 30 seconds default timeout
    onComplete,
    onError,
  } = options;

  const [operations, setOperations] = useState<Map<string, LoadingOperation>>(new Map());
  const [globalLoading, setGlobalLoading] = useState(false);
  const operationCounter = useRef(0);

  /**
   * Start a loading operation
   */
  const startLoading = useCallback((
    name: string,
    message?: string,
    operationTimeout?: number
  ): string => {
    const operationId = `loading_${++operationCounter.current}_${Date.now()}`;
    const startTime = new Date();
    
    const operation: LoadingOperation = {
      id: operationId,
      name,
      state: {
        isLoading: true,
        error: null,
        message: message || initialMessage,
        progress: showProgress ? 0 : undefined,
      },
      startTime,
    };

    // Set timeout if provided
    if (operationTimeout || timeout) {
      const timeoutId = setTimeout(() => {
        setOperations(prev => {
          const newOps = new Map(prev);
          const op = newOps.get(operationId);
          if (op) {
            op.state.isLoading = false;
            op.state.error = 'Operation timed out';
            newOps.set(operationId, { ...op });
          }
          return newOps;
        });
        
        appLogger.warn('Loading operation timed out', { operationId, name, timeout: operationTimeout || timeout });
        onError?.('Operation timed out');
      }, operationTimeout || timeout);
      
      operation.timeoutId = timeoutId;
    }

    setOperations(prev => new Map(prev).set(operationId, operation));
    setGlobalLoading(true);
    
    appLogger.debug('Loading operation started', { operationId, name, message });
    
    return operationId;
  }, [initialMessage, showProgress, timeout, onError]);

  /**
   * Update loading progress
   */
  const updateProgress = useCallback((operationId: string, progress: number, message?: string) => {
    setOperations(prev => {
      const newOps = new Map(prev);
      const operation = newOps.get(operationId);
      
      if (operation) {
        operation.state.progress = Math.min(100, Math.max(0, progress));
        if (message) {
          operation.state.message = message;
        }
        newOps.set(operationId, { ...operation });
      }
      
      return newOps;
    });
  }, []);

  /**
   * Complete a loading operation
   */
  const completeLoading = useCallback((operationId: string, message?: string) => {
    setOperations(prev => {
      const newOps = new Map(prev);
      const operation = newOps.get(operationId);
      
      if (operation) {
        // Clear timeout
        if (operation.timeoutId) {
          clearTimeout(operation.timeoutId);
        }
        
        operation.state.isLoading = false;
        operation.state.error = null;
        if (message) {
          operation.state.message = message;
        }
        if (showProgress) {
          operation.state.progress = 100;
        }
        
        newOps.set(operationId, { ...operation });
        
        appLogger.debug('Loading operation completed', { operationId, name: operation.name });
        onComplete?.();
      }
      
      return newOps;
    });

    // Check if all operations are complete
    setTimeout(() => {
      setOperations(prev => {
        const allComplete = Array.from(prev.values()).every(op => !op.state.isLoading);
        if (allComplete) {
          setGlobalLoading(false);
        }
        return prev;
      });
    }, 100);
  }, [showProgress, onComplete]);

  /**
   * Fail a loading operation
   */
  const failLoading = useCallback((operationId: string, error: string) => {
    setOperations(prev => {
      const newOps = new Map(prev);
      const operation = newOps.get(operationId);
      
      if (operation) {
        // Clear timeout
        if (operation.timeoutId) {
          clearTimeout(operation.timeoutId);
        }
        
        operation.state.isLoading = false;
        operation.state.error = error;
        newOps.set(operationId, { ...operation });
        
        appLogger.error('Loading operation failed', { operationId, name: operation.name, error });
        onError?.(error);
      }
      
      return newOps;
    });

    // Check if all operations are complete
    setTimeout(() => {
      setOperations(prev => {
        const allComplete = Array.from(prev.values()).every(op => !op.state.isLoading);
        if (allComplete) {
          setGlobalLoading(false);
        }
        return prev;
      });
    }, 100);
  }, [onError]);

  /**
   * Cancel a loading operation
   */
  const cancelLoading = useCallback((operationId: string) => {
    setOperations(prev => {
      const newOps = new Map(prev);
      const operation = newOps.get(operationId);
      
      if (operation) {
        // Clear timeout
        if (operation.timeoutId) {
          clearTimeout(operation.timeoutId);
        }
        
        operation.state.isLoading = false;
        operation.state.error = 'Operation cancelled';
        newOps.set(operationId, { ...operation });
        
        appLogger.debug('Loading operation cancelled', { operationId, name: operation.name });
      }
      
      return newOps;
    });

    // Check if all operations are complete
    setTimeout(() => {
      setOperations(prev => {
        const allComplete = Array.from(prev.values()).every(op => !op.state.isLoading);
        if (allComplete) {
          setGlobalLoading(false);
        }
        return prev;
      });
    }, 100);
  }, []);

  /**
   * Clear completed operations
   */
  const clearCompleted = useCallback(() => {
    setOperations(prev => {
      const newOps = new Map();
      let hasActiveOperations = false;
      
      for (const [id, operation] of prev) {
        if (operation.state.isLoading) {
          newOps.set(id, operation);
          hasActiveOperations = true;
        }
      }
      
      if (!hasActiveOperations) {
        setGlobalLoading(false);
      }
      
      return newOps;
    });
  }, []);

  /**
   * Clear all operations
   */
  const clearAll = useCallback(() => {
    setOperations(prev => {
      // Clear all timeouts
      for (const operation of prev.values()) {
        if (operation.timeoutId) {
          clearTimeout(operation.timeoutId);
        }
      }
      return new Map();
    });
    setGlobalLoading(false);
  }, []);

  /**
   * Get operation by ID
   */
  const getOperation = useCallback((operationId: string) => {
    return operations.get(operationId);
  }, [operations]);

  /**
   * Get all active operations
   */
  const getActiveOperations = useCallback(() => {
    return Array.from(operations.values()).filter(op => op.state.isLoading);
  }, [operations]);

  /**
   * Get all completed operations
   */
  const getCompletedOperations = useCallback(() => {
    return Array.from(operations.values()).filter(op => !op.state.isLoading);
  }, [operations]);

  /**
   * Check if specific operation is loading
   */
  const isOperationLoading = useCallback((operationId: string) => {
    const operation = operations.get(operationId);
    return operation?.state.isLoading || false;
  }, [operations]);

  /**
   * Get operation count
   */
  const getOperationCount = useCallback(() => {
    return operations.size;
  }, [operations]);

  /**
   * Get active operation count
   */
  const getActiveOperationCount = useCallback(() => {
    return getActiveOperations().length;
  }, [getActiveOperations]);

  return {
    // State
    globalLoading,
    operations: Array.from(operations.values()),
    
    // Loading control methods
    startLoading,
    updateProgress,
    completeLoading,
    failLoading,
    cancelLoading,
    
    // Management methods
    clearCompleted,
    clearAll,
    
    // Query methods
    getOperation,
    getActiveOperations,
    getCompletedOperations,
    isOperationLoading,
    getOperationCount,
    getActiveOperationCount,
  };
};

export default useLoading;
