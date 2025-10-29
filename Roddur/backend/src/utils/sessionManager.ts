/**
 * Session Manager
 * 
 * Centralized session management for sharing between HTTP and Socket.IO
 */

import { socketLogger } from './logger';

/**
 * Extract the base session ID from Express session cookie format
 * Handles both signed and unsigned session formats
 * 
 * @param sessionCookie - The session cookie value (may be URL encoded)
 * @returns The base session ID without signature
 */
export function extractSessionId(sessionCookie: string): string {
  try {
    // First, URL decode if needed
    let decodedCookie = sessionCookie;
    try {
      decodedCookie = decodeURIComponent(sessionCookie);
    } catch {
      // If decoding fails, use original
      decodedCookie = sessionCookie;
    }

    // Express sessions can be in format: s:baseId.signature
    // or just: baseId (for unsigned sessions)
    if (decodedCookie.startsWith('s:')) {
      // Extract base ID from signed session format
      const parts = decodedCookie.split('.');
      if (parts.length >= 2) {
        // Remove 's:' prefix and return base ID
        return parts[0].substring(2);
      }
    }
    
    // Return as-is if not in signed format
    return decodedCookie;
  } catch (error) {
    socketLogger.error('Failed to extract session ID', { 
      sessionCookie, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    return sessionCookie; // Fallback to original
  }
}

// Global session map to store sessions for Socket.IO access
const sessionMap = new Map<string, any>();

export interface SessionData {
  sessionId: string;
  userId: string;
  username: string;
  email: string;
  googleId: string;
  avatarUrl?: string;
  createdAt: string;
}

/**
 * Store session data for Socket.IO access
 */
export function storeSession(sessionId: string, sessionData: any): void {
  try {
    console.log('🔍 STORE SESSION DEBUG:', {
      sessionId,
      sessionIdType: typeof sessionId,
      sessionIdLength: sessionId?.length,
      hasSessionData: !!sessionData,
      sessionDataKeys: sessionData ? Object.keys(sessionData) : [],
      hasPassport: !!(sessionData?.passport),
      hasUser: !!(sessionData?.passport?.user),
      userId: sessionData?.passport?.user?.id,
      username: sessionData?.passport?.user?.username,
      currentMapSize: sessionMap.size
    });
    
    sessionMap.set(sessionId, sessionData);
    
    console.log('✅ SESSION STORED SUCCESSFULLY:', {
      sessionId,
      userId: sessionData?.passport?.user?.id,
      username: sessionData?.passport?.user?.username,
      newMapSize: sessionMap.size,
      allSessionIds: Array.from(sessionMap.keys())
    });
    
    socketLogger.info('Session stored for Socket.IO access', {
      sessionId,
      userId: sessionData.passport?.user?.id,
      username: sessionData.passport?.user?.username,
      totalSessions: sessionMap.size
    });
  } catch (error) {
    console.error('❌ STORE SESSION ERROR:', error);
    socketLogger.error('Failed to store session', { sessionId, error });
  }
}

/**
 * Retrieve session data for Socket.IO
 */
export function getSession(sessionId: string): any | null {
  try {
    console.log('🔍 GET SESSION DEBUG:', {
      requestedSessionId: sessionId,
      requestedSessionIdType: typeof sessionId,
      requestedSessionIdLength: sessionId?.length,
      currentMapSize: sessionMap.size,
      allSessionIds: Array.from(sessionMap.keys()),
      sessionIdInMap: sessionMap.has(sessionId)
    });
    
    const session = sessionMap.get(sessionId);
    
    if (session) {
      console.log('✅ SESSION FOUND:', {
        sessionId,
        userId: session.passport?.user?.id,
        username: session.passport?.user?.username,
        sessionKeys: Object.keys(session)
      });
      socketLogger.debug('Session retrieved for Socket.IO', {
        sessionId,
        userId: session.passport?.user?.id,
        username: session.passport?.user?.username
      });
    } else {
      console.log('❌ SESSION NOT FOUND:', {
        requestedSessionId: sessionId,
        availableSessionIds: Array.from(sessionMap.keys())
      });
    }
    
    return session || null;
  } catch (error) {
    console.error('❌ GET SESSION ERROR:', error);
    socketLogger.error('Failed to retrieve session', { sessionId, error });
    return null;
  }
}

/**
 * Remove session from storage
 */
export function removeSession(sessionId: string): void {
  try {
    const session = sessionMap.get(sessionId);
    if (session) {
      sessionMap.delete(sessionId);
      socketLogger.info('Session removed from storage', {
        sessionId,
        userId: session.passport?.user?.id,
        username: session.passport?.user?.username,
        remainingSessions: sessionMap.size
      });
    }
  } catch (error) {
    socketLogger.error('Failed to remove session', { sessionId, error });
  }
}

/**
 * Get all active sessions count
 */
export function getActiveSessionsCount(): number {
  return sessionMap.size;
}

/**
 * Get session map for debugging
 */
export function getSessionMap(): Map<string, any> {
  return sessionMap;
}

/**
 * Clear all sessions (for cleanup)
 */
export function clearAllSessions(): void {
  try {
    const count = sessionMap.size;
    sessionMap.clear();
    socketLogger.info('All sessions cleared', { clearedCount: count });
  } catch (error) {
    socketLogger.error('Failed to clear sessions', { error });
  }
}
