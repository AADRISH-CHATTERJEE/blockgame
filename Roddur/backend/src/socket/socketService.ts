/**
 * Socket Service
 * 
 * Main service for handling Socket.IO connections and game events
 */

import { Server as SocketIOServer } from 'socket.io';
import { GameSocketHandler } from './gameSocket';
import { authenticateSocket, optionalSocketAuth } from '../middleware/socketAuth';
import { socketLogger } from '../utils/logger';

export class SocketService {
  private io: SocketIOServer;
  private gameHandler: GameSocketHandler;

  constructor(io: SocketIOServer) {
    this.io = io;
    this.gameHandler = new GameSocketHandler();
    this.setupSocketHandlers();
  }

  /**
   * Setup all socket event handlers
   */
  private setupSocketHandlers(): void {
    // Handle new connections
    this.io.on('connection', (socket) => {
      this.handleConnection(socket);
    });
  }

  /**
   * Handle new socket connection
   */
  private handleConnection(socket: any): void {
    const session = (socket.handshake as any).session;
    const user = session?.passport?.user;
    
    socketLogger.info('Socket connection established', { 
      socketId: socket.id, 
      ip: socket.handshake.address,
      userAgent: socket.handshake.headers['user-agent'],
      hasSession: !!session,
      hasUser: !!user,
      userId: user?.id,
      username: user?.username
    });

    // Auto-authenticate if session exists
    if (user && user.id && user.username) {
      socket.userId = user.id;
      socket.username = user.username;
      socket.isAuthenticated = true;
      
      socketLogger.info('Socket auto-authenticated', {
        socketId: socket.id,
        userId: user.id,
        username: user.username
      });

      // Send current game state immediately for authenticated users
      this.gameHandler.handleConnection(socket);
    }

    // Handle join-game event
    socket.on('join-game', (data: any) => {
      this.handleJoinGame(socket, data);
    });

    // Handle grid-update event
    socket.on('grid-update', (data: any) => {
      this.handleGridUpdate(socket, data);
    });

    // Handle disconnect
    socket.on('disconnect', (reason: string) => {
      this.handleDisconnect(socket, reason);
    });

    // Handle errors
    socket.on('error', (error: Error) => {
      this.handleError(socket, error);
    });
  }

  /**
   * Handle join-game event
   */
  private handleJoinGame(socket: any, data: any): void {
    // Check if socket is already authenticated
    if (socket.isAuthenticated && socket.userId && socket.username) {
      socketLogger.info('User joining game with authenticated socket', {
        socketId: socket.id,
        userId: socket.userId,
        username: socket.username
      });
      
      // Handle join game with authenticated socket
      this.gameHandler.handleJoinGameEvent(socket, data);
      return;
    }
    
    // Fallback to manual authentication
    authenticateSocket(socket, (err) => {
      if (err) {
        socketLogger.warn('Authentication failed for join-game', { 
          socketId: socket.id, 
          error: err.message 
        });
        socket.emit('error', { 
          message: 'Authentication required to join game', 
          code: 'AUTHENTICATION_REQUIRED' 
        });
        return;
      }
      
      // Handle join game with authenticated socket
      this.gameHandler.handleJoinGameEvent(socket, data);
    });
  }

  /**
   * Handle grid-update event
   */
  private handleGridUpdate(socket: any, data: any): void {
    if (!socket.isAuthenticated || !socket.userId) {
      socketLogger.warn('Unauthenticated grid update attempt', {
        socketId: socket.id,
        isAuthenticated: socket.isAuthenticated,
        userId: socket.userId
      });
      
      socket.emit('error', { 
        message: 'Must join game first', 
        code: 'NOT_IN_GAME' 
      });
      return;
    }
    
    socketLogger.info('Grid update request from authenticated user', {
      socketId: socket.id,
      userId: socket.userId,
      username: socket.username,
      data
    });
    
    // Grid update is handled by the game handler
    this.gameHandler.handleConnection(socket);
  }

  /**
   * Handle socket disconnection
   */
  private handleDisconnect(socket: any, reason: string): void {
    socketLogger.info('Socket disconnected', { 
      socketId: socket.id, 
      reason,
      userId: socket.userId 
    });
    
    // Clean up user session if authenticated
    if (socket.userId) {
      this.gameHandler.handleConnection(socket);
    }
  }

  /**
   * Handle socket errors
   */
  private handleError(socket: any, error: Error): void {
    socketLogger.error('Socket error', { 
      socketId: socket.id, 
      userId: socket.userId,
      error: error.message 
    });
  }

  /**
   * Get game handler instance
   */
  getGameHandler(): GameSocketHandler {
    return this.gameHandler;
  }

  /**
   * Cleanup method
   */
  async cleanup(): Promise<void> {
    await this.gameHandler.cleanup();
  }
}
