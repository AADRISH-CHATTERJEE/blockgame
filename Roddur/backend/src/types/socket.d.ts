/**
 * Socket.IO Type Definitions
 */

import { Socket } from 'socket.io';

declare module 'socket.io' {
  interface Handshake {
    session?: any;
  }
}

export interface AuthenticatedSocket extends Socket {
  userId?: string;
  username?: string;
  isAuthenticated?: boolean;
}
