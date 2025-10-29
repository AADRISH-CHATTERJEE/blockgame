/**
 * Socket Service
 * 
 * Handles Socket.IO client connection and real-time game events
 */

import { io, Socket } from 'socket.io-client';
import { socketLogger } from './logger';

export interface GridUpdateData {
  x: number;
  y: number;
  character: string;
}

export interface JoinGameData {
  userId: string;
  username: string;
}

export interface GameState {
  grid: Record<string, string>;
  playerCount: number;
  timestamp: string;
}

export interface GridUpdateEvent {
  userId: string;
  username: string;
  x: number;
  y: number;
  character: string;
  timestamp: string;
  success: boolean;
}

export interface PlayerCountEvent {
  count: number;
  timestamp: string;
}

export interface SocketError {
  message: string;
  code: string;
}

export class SocketService {
  private socket: Socket | null = null;
  private isConnected = false;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;

  constructor() {
    this.setupEventListeners();
  }

  /**
   * Connect to the Socket.IO server
   */
  connect(): void {
    if (this.socket?.connected) {
      socketLogger.warn('Socket already connected');
      return;
    }

    const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
    
    this.socket = io(apiUrl, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      timeout: 20000,
      forceNew: true
    });

    this.setupConnectionListeners();
    socketLogger.info('Socket connection initiated', { apiUrl });
  }

  /**
   * Disconnect from the Socket.IO server
   */
  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
      socketLogger.info('Socket disconnected');
    }
  }

  /**
   * Join the game
   */
  joinGame(userId: string, username: string): void {
    if (!this.socket || !this.isConnected) {
      socketLogger.error('Cannot join game: socket not connected');
      return;
    }

    const joinData: JoinGameData = { userId, username };
    this.socket.emit('join-game', joinData);
    socketLogger.info('Join game request sent', { userId, username });
  }

  /**
   * Update a grid cell
   */
  updateGridCell(x: number, y: number, character: string): void {
    if (!this.socket || !this.isConnected) {
      socketLogger.error('Cannot update grid: socket not connected');
      return;
    }

    const updateData: GridUpdateData = { x, y, character };
    this.socket.emit('grid-update', updateData);
    socketLogger.info('Grid update sent', { x, y, character });
  }

  /**
   * Setup connection event listeners
   */
  private setupConnectionListeners(): void {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      this.isConnected = true;
      this.reconnectAttempts = 0;
      socketLogger.info('Socket connected', { socketId: this.socket?.id });
      
      // Setup game event listeners when connected
      this.setupGameEventListeners();
      
      // Emit custom connect event for components
      this.emit('connect', { socketId: this.socket?.id });
    });

    this.socket.on('disconnect', (reason) => {
      this.isConnected = false;
      socketLogger.warn('Socket disconnected', { reason });
      
      // Emit custom disconnect event for components
      this.emit('disconnect', { reason });
      
      // Attempt to reconnect if not manually disconnected
      if (reason !== 'io client disconnect' && this.reconnectAttempts < this.maxReconnectAttempts) {
        this.attemptReconnect();
      }
    });

    this.socket.on('connect_error', (error) => {
      socketLogger.error('Socket connection error', { error: error.message });
      this.isConnected = false;
      this.emit('connect_error', { error: error.message });
    });

    this.socket.on('reconnect', (attemptNumber) => {
      this.isConnected = true;
      this.reconnectAttempts = 0;
      socketLogger.info('Socket reconnected', { attemptNumber });
      this.emit('reconnect', { attemptNumber });
    });

    this.socket.on('reconnect_error', (error) => {
      socketLogger.error('Socket reconnection error', { error: error.message });
      this.emit('reconnect_error', { error: error.message });
    });

    this.socket.on('reconnect_failed', () => {
      socketLogger.error('Socket reconnection failed after maximum attempts');
      this.emit('reconnect_failed', {});
    });
  }

  /**
   * Setup game event listeners
   */
  private setupEventListeners(): void {
    // This will be called when socket is available
  }

  /**
   * Setup game-specific event listeners
   */
  private setupGameEventListeners(): void {
    if (!this.socket) return;

    // Game state received
    this.socket.on('game-state', (data: GameState) => {
      socketLogger.info('Game state received', { 
        gridCells: Object.keys(data.grid).length,
        playerCount: data.playerCount 
      });
      this.emit('game-state', data);
    });

    // Successfully joined game
    this.socket.on('joined-game', (data: { success: boolean; message: string; userId: string; username: string }) => {
      socketLogger.info('Successfully joined game', data);
      this.emit('joined-game', data);
    });

    // Grid update received
    this.socket.on('grid-updated', (data: GridUpdateEvent) => {
      socketLogger.debug('Grid update received', data);
      this.emit('grid-updated', data);
    });

    // Player count updated
    this.socket.on('player-count-updated', (data: PlayerCountEvent) => {
      socketLogger.debug('Player count updated', data);
      this.emit('player-count-updated', data);
    });

    // User restricted (cooldown, rate limit, etc.)
    this.socket.on('user-restricted', (data: { message: string; code: string }) => {
      socketLogger.warn('User restricted', data);
      this.emit('user-restricted', data);
    });

    // Error received
    this.socket.on('error', (data: SocketError) => {
      socketLogger.error('Socket error received', data);
      this.emit('socket-error', data);
    });
  }

  /**
   * Attempt to reconnect
   */
  private attemptReconnect(): void {
    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
    
    socketLogger.info('Attempting to reconnect', { 
      attempt: this.reconnectAttempts, 
      delay 
    });
    
    setTimeout(() => {
      this.connect();
    }, delay);
  }

  /**
   * Check if socket is connected
   */
  isSocketConnected(): boolean {
    return this.isConnected && this.socket?.connected === true;
  }

  /**
   * Get socket instance
   */
  getSocket(): Socket | null {
    return this.socket;
  }

  /**
   * Emit custom events (for internal use)
   */
  private emit(event: string, data: any): void {
    // This would typically use an event emitter or callback system
    // For now, we'll use a simple approach
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(`socket-${event}`, { detail: data }));
    }
  }

  /**
   * Listen for custom events
   */
  on(event: string, callback: (data: any) => void): void {
    if (typeof window !== 'undefined') {
      window.addEventListener(`socket-${event}`, (e: any) => {
        callback(e.detail);
      });
    }
  }

  /**
   * Remove event listener
   */
  off(event: string, callback: (data: any) => void): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener(`socket-${event}`, callback);
    }
  }
}

// Create singleton instance
export const socketService = new SocketService();
