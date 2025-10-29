/**
 * Socket Authentication Middleware
 * 
 * Handles authentication for Socket.IO connections using session data
 */

import { Socket } from 'socket.io';
import { Request } from 'express';
import { socketLogger } from '../utils/logger';
import { AuthenticatedSocket } from '../types/socket';

/**
 * Socket authentication middleware
 * Verifies that the socket connection is from an authenticated user
 */
export function authenticateSocket(socket: AuthenticatedSocket, next: (err?: Error) => void): void {
  try {
    // Get session data from socket handshake
    const session = (socket.handshake as any).session;
    
    socketLogger.debug('Socket authentication attempt', {
      socketId: socket.id,
      hasSession: !!session,
      hasPassport: !!(session?.passport),
      hasUser: !!(session?.passport?.user),
      sessionKeys: session ? Object.keys(session) : []
    });
    
    if (!session || !session.passport || !session.passport.user) {
      socketLogger.warn('Unauthenticated socket connection attempt', { 
        socketId: socket.id,
        hasSession: !!session,
        hasPassport: !!(session?.passport),
        hasUser: !!(session?.passport?.user)
      });
      
      socket.emit('error', { 
        message: 'Authentication required', 
        code: 'AUTHENTICATION_REQUIRED' 
      });
      socket.disconnect(true);
      return;
    }

    const user = session.passport.user;
    
    // Validate user data
    if (!user.id || !user.username) {
      socketLogger.warn('Invalid user data in socket session', { 
        socketId: socket.id,
        userId: user.id,
        username: user.username
      });
      
      socket.emit('error', { 
        message: 'Invalid user data', 
        code: 'INVALID_USER_DATA' 
      });
      socket.disconnect(true);
      return;
    }

    // Attach user info to socket
    socket.userId = user.id;
    socket.username = user.username;
    socket.isAuthenticated = true;

    socketLogger.info('Socket authenticated successfully', { 
      socketId: socket.id,
      userId: user.id,
      username: user.username
    });

    next();
  } catch (error) {
    socketLogger.error('Socket authentication error', { 
      socketId: socket.id, 
      error: error instanceof Error ? error.message : 'Unknown error'
    });
    
    socket.emit('error', { 
      message: 'Authentication failed', 
      code: 'AUTHENTICATION_FAILED' 
    });
    socket.disconnect(true);
    next(new Error('Authentication failed'));
  }
}

/**
 * Optional socket authentication - doesn't disconnect if not authenticated
 * Useful for public events like getting player count
 */
export function optionalSocketAuth(socket: AuthenticatedSocket, next: (err?: Error) => void): void {
  try {
    const session = (socket.handshake as any).session;
    
    if (session?.passport?.user) {
      const user = session.passport.user;
      
      if (user.id && user.username) {
        socket.userId = user.id;
        socket.username = user.username;
        socket.isAuthenticated = true;
        
        socketLogger.debug('Socket optionally authenticated', { 
          socketId: socket.id,
          userId: user.id,
          username: user.username
        });
      }
    }

    next();
  } catch (error) {
    socketLogger.error('Optional socket authentication error', { 
      socketId: socket.id, 
      error: error instanceof Error ? error.message : 'Unknown error'
    });
    next();
  }
}

/**
 * Check if socket is authenticated
 */
export function isSocketAuthenticated(socket: AuthenticatedSocket): boolean {
  return !!(socket.isAuthenticated && socket.userId && socket.username);
}

/**
 * Get user info from authenticated socket
 */
export function getSocketUser(socket: AuthenticatedSocket): { userId: string; username: string } | null {
  if (isSocketAuthenticated(socket)) {
    return {
      userId: socket.userId!,
      username: socket.username!
    };
  }
  return null;
}
