/**
 * Game Socket Handler
 * 
 * Handles all real-time game events including:
 * - User joining/leaving the game
 * - Grid cell updates
 * - Player count broadcasting
 * - Connection management
 */

import { Socket } from 'socket.io';
import { GridService } from '../services/GridService';
import { PlayerService } from '../services/PlayerService';
import { socketLogger } from '../utils/logger';
import { ValidationError, RateLimitError } from '../utils/errorHandler';
import { AuthenticatedSocket } from '../types/socket';

interface GridUpdateData {
  x: number;
  y: number;
  character: string;
}

interface JoinGameData {
  userId: string;
  username: string;
}

export class GameSocketHandler {
  private gridService: GridService;
  private playerService: PlayerService;
  private connectedUsers: Map<string, AuthenticatedSocket> = new Map();

  constructor() {
    this.gridService = new GridService();
    this.playerService = new PlayerService();
  }

  /**
   * Handle new socket connection
   */
  handleConnection(socket: AuthenticatedSocket): void {
    socketLogger.info('New socket connection', { socketId: socket.id });

    // Set up event listeners
    socket.on('join-game', (data: JoinGameData) => this.handleJoinGame(socket, data));
    socket.on('grid-update', (data: GridUpdateData) => this.handleGridUpdate(socket, data));
    socket.on('disconnect', () => this.handleDisconnection(socket));
    socket.on('error', (error: Error) => this.handleError(socket, error));

    // Send current game state to the new connection
    this.sendCurrentGameState(socket);
  }

  /**
   * Handle join game event (called after authentication)
   */
  handleJoinGameEvent(socket: AuthenticatedSocket, data: JoinGameData): void {
    this.handleJoinGame(socket, data);
  }

  /**
   * Handle user joining the game
   */
  private async handleJoinGame(socket: AuthenticatedSocket, data: JoinGameData): Promise<void> {
    try {
      const { userId, username } = data;

      // Validate input
      if (!userId || !username) {
        socket.emit('error', { message: 'Invalid join data', code: 'INVALID_JOIN_DATA' });
        return;
      }

      // Store user info in socket
      socket.userId = userId;
      socket.username = username;

      // Add to connected users
      this.connectedUsers.set(socket.id, socket);

      // Update player session in database
      await this.playerService.updatePlayerStatus(userId, true);

      socketLogger.info('User joined game', { 
        socketId: socket.id, 
        userId, 
        username,
        totalConnected: this.connectedUsers.size 
      });

      // Notify user of successful join
      socket.emit('joined-game', { 
        success: true, 
        message: 'Successfully joined the game',
        userId,
        username
      });

      // Broadcast updated player count to all users
      await this.broadcastPlayerCount();

    } catch (error) {
      socketLogger.error('Error handling join-game', { socketId: socket.id, error });
      socket.emit('error', { 
        message: 'Failed to join game', 
        code: 'JOIN_GAME_ERROR' 
      });
    }
  }

  /**
   * Handle grid cell update
   */
  private async handleGridUpdate(socket: AuthenticatedSocket, data: GridUpdateData): Promise<void> {
    try {
      const { userId } = socket;
      
      if (!userId) {
        socket.emit('error', { message: 'Not authenticated', code: 'NOT_AUTHENTICATED' });
        return;
      }

      const { x, y, character } = data;

      // Validate input
      if (typeof x !== 'number' || typeof y !== 'number' || typeof character !== 'string') {
        socket.emit('error', { message: 'Invalid grid update data', code: 'INVALID_GRID_DATA' });
        return;
      }

      if (x < 0 || x >= 10 || y < 0 || y >= 10) {
        socket.emit('error', { message: 'Grid coordinates out of bounds', code: 'INVALID_COORDINATES' });
        return;
      }

      if (character.length === 0 || character.length > 10) {
        socket.emit('error', { message: 'Invalid character length', code: 'INVALID_CHARACTER' });
        return;
      }

      // Check if user can update (cooldown check)
      const canUpdate = await this.playerService.canUserUpdate(userId);
      if (!canUpdate) {
        socket.emit('user-restricted', { 
          message: 'You are in cooldown period. Please wait before updating again.',
          code: 'COOLDOWN_ACTIVE'
        });
        return;
      }

      // Update grid cell
      await this.gridService.updateCell(userId, x, y, character);

      socketLogger.info('Grid cell updated', { 
        socketId: socket.id, 
        userId, 
        x, 
        y, 
        character 
      });

      // Broadcast update to all connected users
      this.broadcastGridUpdate({
        userId,
        username: socket.username || 'Unknown',
        x,
        y,
        character,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      socketLogger.error('Error handling grid-update', { socketId: socket.id, error });
      
      if (error instanceof RateLimitError) {
        socket.emit('user-restricted', { 
          message: error.message, 
          code: 'RATE_LIMITED' 
        });
      } else if (error instanceof ValidationError) {
        socket.emit('error', { 
          message: error.message, 
          code: 'VALIDATION_ERROR' 
        });
      } else {
        socket.emit('error', { 
          message: 'Failed to update grid', 
          code: 'GRID_UPDATE_ERROR' 
        });
      }
    }
  }

  /**
   * Handle socket disconnection
   */
  private async handleDisconnection(socket: AuthenticatedSocket): Promise<void> {
    try {
      const { userId } = socket;
      
      if (userId) {
        // Update player session in database
        await this.playerService.updatePlayerStatus(userId, false);
        
        socketLogger.info('User disconnected', { 
          socketId: socket.id, 
          userId,
          totalConnected: this.connectedUsers.size - 1
        });
      }

      // Remove from connected users
      this.connectedUsers.delete(socket.id);

      // Broadcast updated player count
      await this.broadcastPlayerCount();

    } catch (error) {
      socketLogger.error('Error handling disconnection', { socketId: socket.id, error });
    }
  }

  /**
   * Handle socket errors
   */
  private handleError(socket: AuthenticatedSocket, error: Error): void {
    socketLogger.error('Socket error', { 
      socketId: socket.id, 
      userId: socket.userId, 
      error: error.message 
    });
  }

  /**
   * Send current game state to a socket
   */
  private async sendCurrentGameState(socket: AuthenticatedSocket): Promise<void> {
    try {
      const [grid, playerCount] = await Promise.all([
        this.gridService.getCurrentGrid(),
        this.playerService.getOnlineCount()
      ]);

      socket.emit('game-state', {
        grid,
        playerCount,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      socketLogger.error('Error sending game state', { socketId: socket.id, error });
    }
  }

  /**
   * Broadcast grid update to all connected users
   */
  private broadcastGridUpdate(update: {
    userId: string;
    username: string;
    x: number;
    y: number;
    character: string;
    timestamp: string;
  }): void {
    const updateData = {
      ...update,
      success: true
    };

    // Broadcast to all connected users
    this.connectedUsers.forEach((socket) => {
      socket.emit('grid-updated', updateData);
    });

    socketLogger.debug('Grid update broadcasted', { 
      update, 
      recipientCount: this.connectedUsers.size 
    });
  }

  /**
   * Broadcast player count update to all connected users
   */
  private async broadcastPlayerCount(): Promise<void> {
    try {
      const playerCount = this.connectedUsers.size;
      const updateData = {
        count: playerCount,
        timestamp: new Date().toISOString()
      };

      // Broadcast to all connected users
      this.connectedUsers.forEach((socket) => {
        socket.emit('player-count-updated', updateData);
      });

      socketLogger.debug('Player count broadcasted', { 
        count: playerCount, 
        recipientCount: this.connectedUsers.size 
      });

    } catch (error) {
      socketLogger.error('Error broadcasting player count', { error });
    }
  }

  /**
   * Get current connected users count
   */
  getConnectedUsersCount(): number {
    return this.connectedUsers.size;
  }

  /**
   * Get connected users list
   */
  getConnectedUsers(): Array<{ socketId: string; userId: string; username: string }> {
    return Array.from(this.connectedUsers.entries()).map(([socketId, socket]) => ({
      socketId,
      userId: socket.userId || '',
      username: socket.username || 'Unknown'
    }));
  }

  /**
   * Cleanup method for graceful shutdown
   */
  async cleanup(): Promise<void> {
    try {
      // Update all connected users as offline
      const updatePromises = Array.from(this.connectedUsers.values()).map(async (socket) => {
        if (socket.userId) {
          await this.playerService.updatePlayerStatus(socket.userId, false);
        }
      });

      await Promise.all(updatePromises);
      
      // Clear connected users
      this.connectedUsers.clear();
      
      socketLogger.info('Game socket handler cleaned up');
    } catch (error) {
      socketLogger.error('Error during cleanup', { error });
    }
  }
}
