/**
 * useOnlineStatus Hook
 * 
 * Manages online/offline state and provides utilities for handling connectivity
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { appLogger } from '../services/logger';

// ===== CONNECTIVITY TYPES =====
export interface ConnectivityState {
  isOnline: boolean;
  isReconnecting: boolean;
  lastOnlineTime: Date | null;
  lastOfflineTime: Date | null;
  reconnectAttempts: number;
  maxReconnectAttempts: number;
  reconnectDelay: number;
}

export interface OnlineStatusOptions {
  maxReconnectAttempts?: number;
  reconnectDelay?: number;
  checkInterval?: number;
  onOnline?: () => void;
  onOffline?: () => void;
  onReconnect?: () => void;
  onReconnectFailed?: () => void;
}

// ===== ONLINE STATUS HOOK =====
export const useOnlineStatus = (options: OnlineStatusOptions = {}) => {
  const {
    maxReconnectAttempts = 5,
    reconnectDelay = 1000,
    checkInterval = 5000,
    onOnline,
    onOffline,
    onReconnect,
    onReconnectFailed,
  } = options;

  const [connectivity, setConnectivity] = useState<ConnectivityState>({
    isOnline: navigator.onLine,
    isReconnecting: false,
    lastOnlineTime: navigator.onLine ? new Date() : null,
    lastOfflineTime: navigator.onLine ? null : new Date(),
    reconnectAttempts: 0,
    maxReconnectAttempts,
    reconnectDelay,
  });

  const reconnectTimeoutRef = useRef<number | null>(null);
  const checkIntervalRef = useRef<number | null>(null);
  const isReconnectingRef = useRef(false);

  /**
   * Check if we're actually online by making a request
   */
  const checkConnectivity = useCallback(async (): Promise<boolean> => {
    try {
      // Try to fetch a small resource to verify connectivity
      const response = await fetch('/health', {
        method: 'HEAD',
        cache: 'no-cache',
        signal: AbortSignal.timeout(5000),
      });
      
      return response.ok;
    } catch (error) {
      appLogger.debug('Connectivity check failed', { error });
      return false;
    }
  }, []);

  /**
   * Handle going online
   */
  const handleOnline = useCallback(() => {
    const now = new Date();
    
    setConnectivity(prev => ({
      ...prev,
      isOnline: true,
      isReconnecting: false,
      lastOnlineTime: now,
      reconnectAttempts: 0,
    }));

    // Clear any pending reconnection attempts
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }

    isReconnectingRef.current = false;
    
    appLogger.info('Connection restored');
    onOnline?.();
  }, [onOnline]);

  /**
   * Handle going offline
   */
  const handleOffline = useCallback(() => {
    const now = new Date();
    
    setConnectivity(prev => ({
      ...prev,
      isOnline: false,
      lastOfflineTime: now,
    }));

    appLogger.warn('Connection lost');
    onOffline?.();
  }, [onOffline]);

  /**
   * Attempt to reconnect
   */
  const attemptReconnect = useCallback(async () => {
    if (isReconnectingRef.current) {
      return;
    }

    isReconnectingRef.current = true;
    
    setConnectivity(prev => ({
      ...prev,
      isReconnecting: true,
      reconnectAttempts: prev.reconnectAttempts + 1,
    }));

    appLogger.info('Attempting to reconnect', { 
      attempt: connectivity.reconnectAttempts + 1,
      maxAttempts: maxReconnectAttempts 
    });

    try {
      const isOnline = await checkConnectivity();
      
      if (isOnline) {
        handleOnline();
        onReconnect?.();
        return;
      }
    } catch (error) {
      appLogger.debug('Reconnection attempt failed', { error });
    }

    // If we get here, reconnection failed
    isReconnectingRef.current = false;
    
    setConnectivity(prev => ({
      ...prev,
      isReconnecting: false,
    }));

    // Schedule next attempt if we haven't exceeded max attempts
    if (connectivity.reconnectAttempts < maxReconnectAttempts) {
      const delay = reconnectDelay * Math.pow(2, connectivity.reconnectAttempts);
      
      reconnectTimeoutRef.current = setTimeout(() => {
        attemptReconnect();
      }, delay);
      
      appLogger.debug('Scheduling next reconnection attempt', { delay });
    } else {
      appLogger.error('Max reconnection attempts exceeded');
      onReconnectFailed?.();
    }
  }, [
    connectivity.reconnectAttempts,
    maxReconnectAttempts,
    reconnectDelay,
    checkConnectivity,
    handleOnline,
    onReconnect,
    onReconnectFailed,
  ]);

  /**
   * Start reconnection attempts
   */
  const startReconnecting = useCallback(() => {
    if (connectivity.isOnline || isReconnectingRef.current) {
      return;
    }

    attemptReconnect();
  }, [connectivity.isOnline, attemptReconnect]);

  /**
   * Stop reconnection attempts
   */
  const stopReconnecting = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }

    isReconnectingRef.current = false;
    
    setConnectivity(prev => ({
      ...prev,
      isReconnecting: false,
    }));

    appLogger.debug('Reconnection attempts stopped');
  }, []);

  /**
   * Reset reconnection state
   */
  const resetReconnection = useCallback(() => {
    stopReconnecting();
    
    setConnectivity(prev => ({
      ...prev,
      reconnectAttempts: 0,
    }));
  }, [stopReconnecting]);

  /**
   * Force connectivity check
   */
  const forceCheck = useCallback(async () => {
    const isOnline = await checkConnectivity();
    
    if (isOnline && !connectivity.isOnline) {
      handleOnline();
    } else if (!isOnline && connectivity.isOnline) {
      handleOffline();
    }
    
    return isOnline;
  }, [connectivity.isOnline, checkConnectivity, handleOnline, handleOffline]);

  // ===== EFFECTS =====

  /**
   * Set up event listeners for online/offline events
   */
  useEffect(() => {
    const handleOnlineEvent = () => {
      if (!isReconnectingRef.current) {
        handleOnline();
      }
    };

    const handleOfflineEvent = () => {
      handleOffline();
    };

    window.addEventListener('online', handleOnlineEvent);
    window.addEventListener('offline', handleOfflineEvent);

    return () => {
      window.removeEventListener('online', handleOnlineEvent);
      window.removeEventListener('offline', handleOfflineEvent);
    };
  }, [handleOnline, handleOffline]);

  /**
   * Set up periodic connectivity checks
   */
  useEffect(() => {
    if (checkInterval > 0) {
      checkIntervalRef.current = setInterval(() => {
        if (!connectivity.isOnline && !isReconnectingRef.current) {
          forceCheck();
        }
      }, checkInterval);

      return () => {
        if (checkIntervalRef.current) {
          clearInterval(checkIntervalRef.current);
        }
      };
    }
  }, [checkInterval, connectivity.isOnline, forceCheck]);

  /**
   * Cleanup on unmount
   */
  useEffect(() => {
    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (checkIntervalRef.current) {
        clearInterval(checkIntervalRef.current);
      }
    };
  }, []);

  // ===== COMPUTED VALUES =====

  /**
   * Check if we should show offline indicator
   */
  const shouldShowOfflineIndicator = !connectivity.isOnline && !connectivity.isReconnecting;

  /**
   * Check if we should show reconnecting indicator
   */
  const shouldShowReconnectingIndicator = connectivity.isReconnecting;

  /**
   * Get time since last online
   */
  const getTimeSinceLastOnline = useCallback(() => {
    if (!connectivity.lastOnlineTime) return null;
    
    const now = new Date();
    const diffMs = now.getTime() - connectivity.lastOnlineTime.getTime();
    return Math.floor(diffMs / 1000); // seconds
  }, [connectivity.lastOnlineTime]);

  /**
   * Get time since last offline
   */
  const getTimeSinceLastOffline = useCallback(() => {
    if (!connectivity.lastOfflineTime) return null;
    
    const now = new Date();
    const diffMs = now.getTime() - connectivity.lastOfflineTime.getTime();
    return Math.floor(diffMs / 1000); // seconds
  }, [connectivity.lastOfflineTime]);

  return {
    // State
    isOnline: connectivity.isOnline,
    isReconnecting: connectivity.isReconnecting,
    reconnectAttempts: connectivity.reconnectAttempts,
    maxReconnectAttempts: connectivity.maxReconnectAttempts,
    
    // Computed values
    shouldShowOfflineIndicator,
    shouldShowReconnectingIndicator,
    timeSinceLastOnline: getTimeSinceLastOnline(),
    timeSinceLastOffline: getTimeSinceLastOffline(),
    
    // Actions
    startReconnecting,
    stopReconnecting,
    resetReconnection,
    forceCheck,
  };
};

export default useOnlineStatus;
