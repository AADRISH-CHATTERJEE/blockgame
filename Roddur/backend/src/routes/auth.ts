import express from 'express';
import passport from '../config/passport';
import { User } from '../models/User';
import { authLogger } from '../utils/logger';
import { createSuccessResponse, createErrorResponse, handleError, AuthenticationError } from '../utils/errorHandler';
// Session management is now handled by Express session middleware

const router = express.Router();

// Google OAuth login
router.get('/google', passport.authenticate('google', {
  scope: ['profile', 'email']
}));

// Google OAuth callback
router.get('/google/callback', 
  passport.authenticate('google', { 
    failureRedirect: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/?error=auth_failed` 
  }),
  (req, res) => {
    try {
      const user = req.user as User;
      const sessionId = req.sessionID;
      
      authLogger.info('Google OAuth successful', { 
        userId: user?.id,
        sessionId: sessionId,
        username: user?.username
      });
      
      // Session is automatically stored by Express session middleware
      authLogger.info('Session created by Express middleware', {
        sessionId,
        userId: user?.id,
        username: user?.username
      });
      
      // Successful authentication, redirect to frontend
      res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/?success=true`);
    } catch (error) {
      authLogger.error('Error in OAuth callback', { error });
      res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/?error=callback_error`);
    }
  }
);

/**
 * Get current authenticated user
 * GET /auth/me
 */
router.get('/me', (req, res) => {
  try {
    const user = req.user as User;
    const isAuthenticated = req.isAuthenticated();
    
    authLogger.debug('Auth check request', { 
      isAuthenticated, 
      hasUser: !!user, 
      userId: user?.id,
      sessionId: req.sessionID,
      cookies: req.headers.cookie
    });
    
    if (user && isAuthenticated) {
      authLogger.debug('User profile requested', { userId: user.id });
      
      // Session is automatically managed by Express session middleware
      authLogger.debug('Session accessed by Express middleware', {
        sessionId: req.sessionID,
        userId: user.id
      });
      
      res.json(createSuccessResponse(user, 'User profile retrieved successfully'));
    } else {
      authLogger.warn('Unauthenticated access to /me endpoint', { 
        isAuthenticated, 
        hasUser: !!user,
        sessionId: req.sessionID 
      });
      res.status(401).json(createErrorResponse('Not authenticated', 401, 'AUTHENTICATION_REQUIRED'));
    }
  } catch (error) {
    authLogger.error('Error getting current user', { error });
    res.status(500).json(handleError(error));
  }
});

/**
 * Logout current user
 * POST /auth/logout
 */
router.post('/logout', (req, res) => {
  try {
    const user = req.user as User;
    req.logout((err) => {
      if (err) {
        authLogger.error('Logout failed', { userId: user?.id, error: err });
        return res.status(500).json(createErrorResponse('Logout failed', 500, 'LOGOUT_FAILED', err.message));
      }
      authLogger.info('User logged out successfully', { userId: user?.id });
      return res.json(createSuccessResponse(null, 'Logged out successfully'));
    });
  } catch (error) {
    authLogger.error('Error during logout', { error });
    res.status(500).json(handleError(error));
  }
});

export default router;
