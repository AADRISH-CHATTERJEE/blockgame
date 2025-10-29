/**
 * useSocket Hook
 * 
 * React hook for managing Socket.IO connection and game events
 */

import { useEffect, useRef, useState } from 'react';
import { socketService } from '../services/socketService';
import type { GridUpdateEvent, PlayerCountEvent, GameState, SocketError } from '../services/socketService';
import { socketLogger } from '../services/logger';

export interface UseSocketReturn {
  isConnected: boolean;
  joinGame: (userId: string, username: string) => void;
  updateGridCell: (x: number, y: number, character: string) => void;
  disconnect: () => void;
  onGameState: (callback: (data: GameState) => void) => void;
  onGridUpdate: (callback: (data: GridUpdateEvent) => void) => void;
  onPlayerCountUpdate: (callback: (data: PlayerCountEvent) => void) => void;
  onUserRestricted: (callback: (data: { message: string; code: string }) => void) => void;
  onSocketError: (callback: (data: SocketError) => void) => void;
  onJoinedGame: (callback: (data: { success: boolean; message: string; userId: string; username: string }) => void) => void;
}

interface User {
  id: string;
  username: string;
}

export const useSocket = (user?: User | null): UseSocketReturn => {
  const [isConnected, setIsConnected] = useState(false);
  const callbacksRef = useRef<{
    gameState?: (data: GameState) => void;
    gridUpdate?: (data: GridUpdateEvent) => void;
    playerCountUpdate?: (data: PlayerCountEvent) => void;
    userRestricted?: (data: { message: string; code: string }) => void;
    socketError?: (data: SocketError) => void;
    joinedGame?: (data: { success: boolean; message: string; userId: string; username: string }) => void;
  }>({});

  // Connect/disconnect based on user authentication
  useEffect(() => {
    if (user) {
      // User is authenticated, connect to socket
      socketLogger.info('User authenticated, connecting to socket', { userId: user.id, username: user.username });
      socketService.connect();
    } else {
      // User is not authenticated, disconnect from socket
      socketLogger.info('User not authenticated, disconnecting from socket');
      socketService.disconnect();
      setIsConnected(false);
    }
  }, [user]);

  useEffect(() => {
    // Connect to socket when hook is mounted
    // socketService.connect(); // Removed - now handled by user effect above

    // Check connection status
    const checkConnection = () => {
      setIsConnected(socketService.isSocketConnected());
    };

    // Initial check
    checkConnection();

    // Set up event listeners
    const handleConnect = () => {
      setIsConnected(true);
      socketLogger.info('Socket connected in hook');
    };

    const handleDisconnect = () => {
      setIsConnected(false);
      socketLogger.info('Socket disconnected in hook');
    };

    const handleGameState = (data: GameState) => {
      callbacksRef.current.gameState?.(data);
    };

    const handleGridUpdate = (data: GridUpdateEvent) => {
      callbacksRef.current.gridUpdate?.(data);
    };

    const handlePlayerCountUpdate = (data: PlayerCountEvent) => {
      callbacksRef.current.playerCountUpdate?.(data);
    };

    const handleUserRestricted = (data: { message: string; code: string }) => {
      callbacksRef.current.userRestricted?.(data);
    };

    const handleSocketError = (data: SocketError) => {
      callbacksRef.current.socketError?.(data);
    };

    const handleJoinedGame = (data: { success: boolean; message: string; userId: string; username: string }) => {
      callbacksRef.current.joinedGame?.(data);
    };

    // Listen for socket events
    socketService.on('connect', handleConnect);
    socketService.on('disconnect', handleDisconnect);
    socketService.on('game-state', handleGameState);
    socketService.on('grid-updated', handleGridUpdate);
    socketService.on('player-count-updated', handlePlayerCountUpdate);
    socketService.on('user-restricted', handleUserRestricted);
    socketService.on('socket-error', handleSocketError);
    socketService.on('joined-game', handleJoinedGame);

    // Cleanup on unmount
    return () => {
      socketService.off('connect', handleConnect);
      socketService.off('disconnect', handleDisconnect);
      socketService.off('game-state', handleGameState);
      socketService.off('grid-updated', handleGridUpdate);
      socketService.off('player-count-updated', handlePlayerCountUpdate);
      socketService.off('user-restricted', handleUserRestricted);
      socketService.off('socket-error', handleSocketError);
      socketService.off('joined-game', handleJoinedGame);
    };
  }, []);

  const joinGame = (userId: string, username: string) => {
    socketService.joinGame(userId, username);
  };

  const updateGridCell = (x: number, y: number, character: string) => {
    socketService.updateGridCell(x, y, character);
  };

  const disconnect = () => {
    socketService.disconnect();
    setIsConnected(false);
  };

  const onGameState = (callback: (data: GameState) => void) => {
    callbacksRef.current.gameState = callback;
  };

  const onGridUpdate = (callback: (data: GridUpdateEvent) => void) => {
    callbacksRef.current.gridUpdate = callback;
  };

  const onPlayerCountUpdate = (callback: (data: PlayerCountEvent) => void) => {
    callbacksRef.current.playerCountUpdate = callback;
  };

  const onUserRestricted = (callback: (data: { message: string; code: string }) => void) => {
    callbacksRef.current.userRestricted = callback;
  };

  const onSocketError = (callback: (data: SocketError) => void) => {
    callbacksRef.current.socketError = callback;
  };

  const onJoinedGame = (callback: (data: { success: boolean; message: string; userId: string; username: string }) => void) => {
    callbacksRef.current.joinedGame = callback;
  };

  return {
    isConnected,
    joinGame,
    updateGridCell,
    disconnect,
    onGameState,
    onGridUpdate,
    onPlayerCountUpdate,
    onUserRestricted,
    onSocketError,
    onJoinedGame,
  };
};
