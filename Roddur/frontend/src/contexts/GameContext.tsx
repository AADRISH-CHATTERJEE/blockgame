/**
 * Game Context
 * 
 * Manages game state including grid, player count, and real-time updates
 */

import React, { createContext, useContext, useReducer, useEffect, useRef, type ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { useSocket } from '../hooks/useSocket';
import { useErrorHandler } from '../hooks/useErrorHandler';
import { useLoading } from '../hooks/useLoading';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { apiService } from '../services/apiService';
import type { 
  GameState, 
  GridState
} from '../../../shared/types';
import { gameLogger } from '../services/logger';

// ===== GAME ACTIONS =====
type GameAction =
  | { type: 'SET_GRID'; payload: GridState }
  | { type: 'UPDATE_CELL'; payload: { x: number; y: number; character: string; username: string; timestamp: string } }
  | { type: 'SET_PLAYER_COUNT'; payload: number }
  | { type: 'SET_SELECTED_CELL'; payload: { x: number; y: number } | null }
  | { type: 'SET_CHARACTER_MODAL_OPEN'; payload: boolean }
  | { type: 'SET_CAN_UPDATE'; payload: boolean }
  | { type: 'SET_CONNECTED'; payload: boolean }
  | { type: 'SET_LAST_UPDATE'; payload: string | null }
  | { type: 'RESET_GAME' };

// ===== INITIAL STATE =====
const initialState: GameState = {
  grid: {},
  playerCount: 0,
  currentUser: null,
  canUpdate: true,
  selectedCell: null,
  isCharacterModalOpen: false,
  isConnected: false,
  lastUpdate: null,
};

// ===== GAME REDUCER =====
function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'SET_GRID':
      return { ...state, grid: action.payload };
    
    case 'UPDATE_CELL': {
      const { x, y, character, timestamp } = action.payload;
      const newGrid = { ...state.grid };
      const key = `${x},${y}`;
      
      if (character) {
        newGrid[key] = character;
      } else {
        delete newGrid[key];
      }
      
      return {
        ...state,
        grid: newGrid,
        lastUpdate: timestamp,
      };
    }
    
    case 'SET_PLAYER_COUNT':
      return { ...state, playerCount: action.payload };
    
    case 'SET_SELECTED_CELL':
      return { ...state, selectedCell: action.payload };
    
    case 'SET_CHARACTER_MODAL_OPEN':
      return { ...state, isCharacterModalOpen: action.payload };
    
    case 'SET_CAN_UPDATE':
      return { ...state, canUpdate: action.payload };
    
    case 'SET_CONNECTED':
      return { ...state, isConnected: action.payload };
    
    case 'SET_LAST_UPDATE':
      return { ...state, lastUpdate: action.payload };
    
    case 'RESET_GAME':
      return { ...initialState, currentUser: state.currentUser };
    
    default:
      return state;
  }
}

// ===== GAME CONTEXT =====
interface GameContextType {
  // State
  gameState: GameState;
  
  // Actions
  selectCell: (x: number, y: number) => void;
  clearSelection: () => void;
  openCharacterModal: () => void;
  closeCharacterModal: () => void;
  updateGridCell: (character: string) => Promise<void>;
  refreshGameState: () => Promise<void>;
  
  // Computed values
  getCellCharacter: (x: number, y: number) => string | undefined;
  isCellSelected: (x: number, y: number) => boolean;
  canUserUpdate: () => boolean;
}

const GameContext = createContext<GameContextType | undefined>(undefined);

// ===== GAME PROVIDER =====
interface GameProviderProps {
  children: ReactNode;
}

export const GameProvider: React.FC<GameProviderProps> = ({ children }) => {
  const [gameState, dispatch] = useReducer(gameReducer, initialState);
  const { user } = useAuth();
  const { handleError } = useErrorHandler();
  const { startLoading, completeLoading, failLoading } = useLoading();
  const { isOnline } = useOnlineStatus();
  const { 
    isConnected, 
    joinGame, 
    updateGridCell: socketUpdateGridCell,
    onGameState,
    onGridUpdate,
    onPlayerCountUpdate,
    onUserRestricted,
    onSocketError,
    onJoinedGame
  } = useSocket(user);

  // Update current user when auth changes
  useEffect(() => {
    dispatch({ type: 'SET_GRID', payload: {} });
    dispatch({ type: 'SET_PLAYER_COUNT', payload: 0 });
    dispatch({ type: 'SET_SELECTED_CELL', payload: null });
    dispatch({ type: 'SET_CHARACTER_MODAL_OPEN', payload: false });
    dispatch({ type: 'SET_CAN_UPDATE', payload: true });
    dispatch({ type: 'SET_LAST_UPDATE', payload: null });
  }, [user]);

  // Update connection status
  useEffect(() => {
    dispatch({ type: 'SET_CONNECTED', payload: isConnected });
  }, [isConnected]);

  // Load initial game state when user is authenticated
  useEffect(() => {
    if (user && isOnline) {
      loadInitialGameState();
    }
  }, [user, isOnline]);

  // Join game when user is authenticated and connected
  useEffect(() => {
    // Guard to emit join only once per connection
    const joinedRef = (window as any).__grid_joinedRef || { current: false };
    (window as any).__grid_joinedRef = joinedRef;

    if (user && isConnected && !joinedRef.current) {
      joinedRef.current = true;
      gameLogger.info('Joining game', { userId: user.id, username: user.username });
      setTimeout(() => {
        joinGame(user.id, user.username);
      }, 100);
    }
  }, [user, isConnected, joinGame]);

  // Load initial game state from API
  const loadInitialGameState = async () => {
    if (!user) return;

    const loadingId = startLoading('load-game-state', 'Loading game state...');
    
    try {
      // Load current grid state
      const gridState = await apiService.getCurrentGrid();
      dispatch({ type: 'SET_GRID', payload: gridState });

      // Load player count
      const playerCount = await apiService.getOnlinePlayerCount();
      dispatch({ type: 'SET_PLAYER_COUNT', payload: playerCount });

      // Load user's update permission
      const canUpdate = await apiService.canUserUpdate();
      dispatch({ type: 'SET_CAN_UPDATE', payload: canUpdate });

      completeLoading(loadingId, 'Game state loaded');
      gameLogger.info('Initial game state loaded', { 
        gridCells: Object.keys(gridState).length,
        playerCount,
        canUpdate 
      });
    } catch (error) {
      failLoading(loadingId, 'Failed to load game state');
      handleError(error, { 
        fallbackMessage: 'Failed to load game state. Please refresh the page.',
        retryable: true 
      });
    }
  };

  // Socket event handlers
  useEffect(() => {
    // Handle game state updates
    onGameState((data) => {
      gameLogger.info('Game state received', { 
        gridCells: Object.keys(data.grid).length,
        playerCount: data.playerCount 
      });
      dispatch({ type: 'SET_GRID', payload: data.grid });
      dispatch({ type: 'SET_PLAYER_COUNT', payload: data.playerCount });
    });

    // Handle grid updates
    onGridUpdate((data) => {
      gameLogger.debug('Grid update received', data);
      dispatch({
        type: 'UPDATE_CELL',
        payload: {
          x: data.x,
          y: data.y,
          character: data.character,
          username: 'Unknown',
          timestamp: data.timestamp,
        },
      });
    });

    // Handle player count updates
    onPlayerCountUpdate((data) => {
      gameLogger.debug('Player count updated', data);
      dispatch({ type: 'SET_PLAYER_COUNT', payload: data.count });
    });

    // Handle user restrictions (cooldown, etc.)
    onUserRestricted((data) => {
      gameLogger.warn('User restricted', data);
      dispatch({ type: 'SET_CAN_UPDATE', payload: false });
      
      // Show restriction message (could be enhanced with toast notifications)
      console.warn('User restriction:', data.message);
    });

    // Handle socket errors (do not mark as disconnected here to avoid loops)
    onSocketError((data) => {
      gameLogger.error('Socket error received', data);
      
      // Show user-friendly error message
      if (data.code === 'AUTHENTICATION_REQUIRED') {
        console.warn('Authentication required for game features');
      } else if (data.code === 'NOT_IN_GAME') {
        console.warn('Please join the game first');
      } else {
        console.error('Socket error:', data.message);
      }
    });

    // Handle successful game join
    onJoinedGame((data) => {
      gameLogger.info('Successfully joined game', data);
      dispatch({ type: 'SET_CAN_UPDATE', payload: true });
    });

  }, [onGameState, onGridUpdate, onPlayerCountUpdate, onUserRestricted, onSocketError, onJoinedGame]);

  // ===== GAME ACTIONS =====
  const selectCell = (x: number, y: number) => {
    if (!user) return;
    
    dispatch({ type: 'SET_SELECTED_CELL', payload: { x, y } });
    dispatch({ type: 'SET_CHARACTER_MODAL_OPEN', payload: true });
    
    gameLogger.debug('Cell selected', { x, y });
  };

  const clearSelection = () => {
    dispatch({ type: 'SET_SELECTED_CELL', payload: null });
    dispatch({ type: 'SET_CHARACTER_MODAL_OPEN', payload: false });
  };

  const openCharacterModal = () => {
    dispatch({ type: 'SET_CHARACTER_MODAL_OPEN', payload: true });
  };

  const closeCharacterModal = () => {
    dispatch({ type: 'SET_CHARACTER_MODAL_OPEN', payload: false });
    dispatch({ type: 'SET_SELECTED_CELL', payload: null });
  };

  const updateGridCell = async (character: string) => {
    if (!user || !gameState.selectedCell || !gameState.canUpdate) return;
    
    const { x, y } = gameState.selectedCell;
    const loadingId = startLoading('update-grid-cell', 'Updating grid cell...');
    
    gameLogger.info('Updating grid cell', { x, y, character });
    
    try {
      // Update via API first for persistence
      await apiService.updateGridCell(x, y, character);
      
      // Then send via socket for real-time updates
      socketUpdateGridCell(x, y, character);
      
      completeLoading(loadingId, 'Grid cell updated');
      gameLogger.info('Grid cell updated successfully', { x, y, character });
      
      // Close modal
      closeCharacterModal();
    } catch (error) {
      failLoading(loadingId, 'Failed to update grid cell');
      handleError(error, { 
        fallbackMessage: 'Failed to update grid cell. Please try again.',
        retryable: true 
      });
    }
  };

  // ===== COMPUTED VALUES =====
  const getCellCharacter = (x: number, y: number): string | undefined => {
    const key = `${x},${y}`;
    return gameState.grid[key];
  };

  const isCellSelected = (x: number, y: number): boolean => {
    return gameState.selectedCell?.x === x && gameState.selectedCell?.y === y;
  };

  const canUserUpdate = (): boolean => {
    return !!(user && gameState.canUpdate && gameState.isConnected && isOnline);
  };

  const refreshGameState = async () => {
    if (!user) return;
    await loadInitialGameState();
  };

  // ===== CONTEXT VALUE =====
  const value: GameContextType = {
    gameState: {
      ...gameState,
      currentUser: user,
    },
    selectCell,
    clearSelection,
    openCharacterModal,
    closeCharacterModal,
    updateGridCell,
    getCellCharacter,
    isCellSelected,
    canUserUpdate,
    refreshGameState,
  };

  return (
    <GameContext.Provider value={value}>
      {children}
    </GameContext.Provider>
  );
};

// ===== GAME HOOK =====
export const useGame = (): GameContextType => {
  const context = useContext(GameContext);
  if (context === undefined) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
};
