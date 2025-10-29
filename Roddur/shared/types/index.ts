// Shared TypeScript types for the multiplayer grid game

export interface User {
  id: string;
  googleId: string;
  username: string;
  email: string;
  avatarUrl?: string;
  createdAt: string;
}

export interface GridUpdate {
  id: string;
  user_id: string;
  position_x: number;
  position_y: number;
  character: string;
  created_at: string;
}

export interface PlayerSession {
  id: string;
  user_id: string;
  is_online: boolean;
  last_seen: string;
  can_update_at: string;
}

export interface GridState {
  [key: string]: string; // "x,y" -> character
}

export interface GridUpdateData {
  x: number;
  y: number;
  character: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// Socket.IO Event Types
export interface SocketEvents {
  // Client -> Server
  'join-game': () => void;
  'grid-update': (data: GridUpdateData) => void;
  'disconnect': () => void;

  // Server -> Client
  'grid-updated': (update: GridUpdate) => void;
  'player-count-updated': (count: number) => void;
  'user-restricted': (message: string) => void;
  'error': (error: string) => void;
}

// ===== GAME STATE TYPES =====
export interface GameState {
  grid: GridState;
  playerCount: number;
  currentUser: User | null;
  canUpdate: boolean;
  selectedCell: { x: number; y: number } | null;
  isCharacterModalOpen: boolean;
  isConnected: boolean;
  lastUpdate: string | null;
}

// ===== GRID CELL TYPES =====
export interface GridCell {
  x: number;
  y: number;
  character?: string;
  lastUpdated?: string;
  lastUpdatedBy?: string;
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

export interface UserRestriction {
  message: string;
  code: string;
}

// ===== COMPONENT PROPS TYPES =====
export interface GridBoardProps {
  gridState: GridState;
  onCellClick: (x: number, y: number) => void;
  userCanUpdate: boolean;
  selectedCell: { x: number; y: number } | null;
  lastUpdate?: GridUpdateEvent;
}

export interface GridCellProps {
  x: number;
  y: number;
  character?: string;
  isClickable: boolean;
  isSelected: boolean;
  lastUpdated?: string;
  lastUpdatedBy?: string;
  onClick: () => void;
}

export interface PlayerCountProps {
  count: number;
  isConnected: boolean;
}

export interface CharacterInputProps {
  isOpen: boolean;
  cellPosition: { x: number; y: number } | null;
  currentCharacter?: string;
  onSubmit: (character: string) => void;
  onClose: () => void;
  isSubmitting?: boolean;
}

// ===== API RESPONSE TYPES =====
export interface GridHistoryResponse {
  updates: GridUpdate[];
  total: number;
  page: number;
  limit: number;
}

export interface PlayerStatsResponse {
  totalUpdates: number;
  lastUpdate: string | null;
  isOnline: boolean;
  canUpdate: boolean;
  cooldownRemaining?: number;
}

// Game Constants
export const GRID_SIZE = 10;
export const MAX_CHARACTER_LENGTH = 10;
export const UPDATE_COOLDOWN_MS = 60000; // 1 minute
export const SOCKET_RECONNECT_ATTEMPTS = 5;
export const SOCKET_RECONNECT_DELAY = 1000;
