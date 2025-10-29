/**
 * Express TypeScript Declarations
 * Extends Express types to include our custom User type
 */

import { User } from '../models/User';

declare global {
  namespace Express {
    interface User extends User {}
  }
}

export {};
