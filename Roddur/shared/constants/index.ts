// Shared constants for the multiplayer grid game

// ===== GRID GAME CONSTANTS =====
export const GRID_SIZE = 10;
export const MAX_CHARACTER_LENGTH = 10;
export const UPDATE_COOLDOWN_MS = 60000; // 1 minute

// ===== SOCKET CONSTANTS =====
export const SOCKET_RECONNECT_ATTEMPTS = 5;
export const SOCKET_RECONNECT_DELAY = 1000;
export const SOCKET_TIMEOUT = 20000;

// ===== API CONSTANTS =====
export const API_TIMEOUT = 10000;
export const RATE_LIMIT_WINDOW = 60000; // 1 minute
export const RATE_LIMIT_MAX_REQUESTS = 1000;

// ===== UI CONSTANTS =====
export const ANIMATION_DURATION = 200;
export const TOAST_DURATION = 3000;
export const MODAL_ANIMATION_DURATION = 150;

// ===== GAME RULES =====
export const MIN_CHARACTER_LENGTH = 1;
export const ALLOWED_CHARACTERS = /^[a-zA-Z0-9\s\-_.,!?@#$%^&*()+={}[\]|\\:";'<>?/~`]*$/;
export const GRID_COORDINATE_MIN = 0;
export const GRID_COORDINATE_MAX = GRID_SIZE - 1;

// ===== ERROR MESSAGES =====
export const ERROR_MESSAGES = {
  NETWORK_ERROR: 'Network error. Please check your connection.',
  AUTHENTICATION_REQUIRED: 'Please sign in to play the game.',
  COOLDOWN_ACTIVE: 'You are in cooldown period. Please wait before updating again.',
  INVALID_CHARACTER: 'Invalid character. Please use letters, numbers, or common symbols.',
  COORDINATE_OUT_OF_BOUNDS: 'Grid coordinates are out of bounds.',
  SOCKET_CONNECTION_FAILED: 'Failed to connect to game server.',
  GRID_UPDATE_FAILED: 'Failed to update grid cell.',
} as const;

// ===== SUCCESS MESSAGES =====
export const SUCCESS_MESSAGES = {
  GRID_UPDATED: 'Grid cell updated successfully!',
  GAME_JOINED: 'Successfully joined the game!',
  CONNECTION_RESTORED: 'Connection to game server restored.',
} as const;

export const SOCKET_EVENTS = {
  // Client -> Server
  JOIN_GAME: 'join-game',
  GRID_UPDATE: 'grid-update',
  DISCONNECT: 'disconnect',
  
  // Server -> Client
  GRID_UPDATED: 'grid-updated',
  PLAYER_COUNT_UPDATED: 'player-count-updated',
  USER_RESTRICTED: 'user-restricted',
  ERROR: 'error',
} as const;

export const API_ENDPOINTS = {
  // Authentication
  AUTH: {
    GOOGLE: '/auth/google',
    GOOGLE_CALLBACK: '/auth/google/callback',
    LOGOUT: '/auth/logout',
    ME: '/auth/me',
  },
  
  // Grid Management
  GRID: {
    BASE: '/api/grid',
    HISTORY: '/api/grid/history',
    UPDATE: '/api/grid/update',
  },
  
  // Player Management
  PLAYERS: {
    ONLINE: '/api/players/online',
    ME: '/api/players/me',
    STATUS: '/api/players/status',
  },
  
  // User Management
  USERS: {
    ME: '/api/users/me',
  },
} as const;

export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INTERNAL_SERVER_ERROR: 500,
} as const;
