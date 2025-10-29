import { Request, Response, NextFunction } from 'express';

// Simple middleware to check if user is authenticated
export const requireAuth = (req: Request, res: Response, next: NextFunction) => {
  if (req.user) {
    return next();
  }
  
  res.status(401).json({
    success: false,
    message: 'Authentication required'
  });
};

// Alias for requireAuth
export const isAuthenticated = requireAuth;

// Optional middleware to add user info to request
export const addUserInfo = (req: Request, res: Response, next: NextFunction) => {
  if (req.user) {
    // User is already in req.user from passport
    return next();
  }
  
  next();
};
