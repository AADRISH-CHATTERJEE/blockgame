import express from 'express';
import { PlayerService } from '../services/PlayerService';
import { isAuthenticated } from '../middleware/auth';
import { apiLogger } from '../utils/logger';
import { createSuccessResponse, createErrorResponse, handleError, ValidationError } from '../utils/errorHandler';

const router = express.Router();
const playerService = new PlayerService();

/**
 * Get online player count
 * GET /api/players/online
 */
router.get('/online', async (req, res) => {
  try {
    apiLogger.debug('Online player count requested');
    const count = await playerService.getOnlineCount();
    res.json(createSuccessResponse({ count }, 'Online player count retrieved successfully'));
  } catch (error) {
    apiLogger.error('Error getting online player count', { error });
    res.status(500).json(handleError(error));
  }
});

/**
 * Get all online players
 * GET /api/players/online-list
 */
router.get('/online-list', async (req, res) => {
  try {
    apiLogger.debug('Online players list requested');
    const players = await playerService.getOnlineUsers();
    res.json(createSuccessResponse(players, 'Online players retrieved successfully'));
  } catch (error) {
    apiLogger.error('Error getting online players', { error });
    res.status(500).json(handleError(error));
  }
});

/**
 * Get current player session
 * GET /api/players/me
 */
router.get('/me', isAuthenticated, async (req, res) => {
  try {
    const userId = (req.user as any).id;
    apiLogger.debug('Player session requested', { userId });
    
    const session = await playerService.getPlayerSession(userId);
    res.json(createSuccessResponse(session, 'Player session retrieved successfully'));
  } catch (error) {
    apiLogger.error('Error getting player session', { userId: (req.user as any)?.id, error });
    res.status(500).json(handleError(error));
  }
});

/**
 * Update player status
 * PUT /api/players/status
 * Body: { isOnline: boolean }
 */
router.put('/status', isAuthenticated, async (req, res) => {
  try {
    const { isOnline } = req.body;
    const userId = (req.user as any).id;

    // Validate required fields
    if (typeof isOnline !== 'boolean') {
      res.status(400).json(createErrorResponse(
        'isOnline must be a boolean value',
        400,
        'INVALID_TYPE'
      ));
      return;
    }

    apiLogger.info('Player status update requested', { userId, isOnline });
    const session = await playerService.updatePlayerStatus(userId, isOnline);
    
    res.json(createSuccessResponse(session, 'Player status updated successfully'));
  } catch (error) {
    apiLogger.error('Error updating player status', { userId: (req.user as any)?.id, error });
    res.status(500).json(handleError(error));
  }
});

/**
 * Create or ensure player session exists
 * POST /api/players/session
 */
router.post('/session', isAuthenticated, async (req, res) => {
  try {
    const userId = (req.user as any).id;
    apiLogger.info('Player session creation/update requested', { userId });
    
    const session = await playerService.ensurePlayerSession(userId);
    res.json(createSuccessResponse(session, 'Player session ensured successfully'));
  } catch (error) {
    apiLogger.error('Error ensuring player session', { userId: (req.user as any)?.id, error });
    res.status(500).json(handleError(error));
  }
});

/**
 * Set player cooldown
 * POST /api/players/cooldown
 * Body: { minutes: number }
 */
router.post('/cooldown', isAuthenticated, async (req, res) => {
  try {
    const { minutes } = req.body;
    const userId = (req.user as any).id;

    // Validate required fields
    if (typeof minutes !== 'number') {
      res.status(400).json(createErrorResponse(
        'minutes must be a number',
        400,
        'INVALID_TYPE'
      ));
      return;
    }

    apiLogger.info('Player cooldown set requested', { userId, minutes });
    const session = await playerService.setPlayerCooldown(userId, minutes);
    
    res.json(createSuccessResponse(session, 'Player cooldown set successfully'));
  } catch (error) {
    apiLogger.error('Error setting player cooldown', { userId: (req.user as any)?.id, error });
    
    if (error instanceof ValidationError) {
      res.status(400).json(handleError(error));
    } else {
      res.status(500).json(handleError(error));
    }
  }
});

/**
 * Check if user can make updates
 * GET /api/players/can-update
 */
router.get('/can-update', isAuthenticated, async (req, res) => {
  try {
    const userId = (req.user as any).id;
    apiLogger.debug('Update permission check requested', { userId });
    
    const canUpdate = await playerService.canUserUpdate(userId);
    res.json(createSuccessResponse({ canUpdate }, 'Update permission retrieved successfully'));
  } catch (error) {
    apiLogger.error('Error checking update permission', { userId: (req.user as any)?.id, error });
    res.status(500).json(handleError(error));
  }
});

/**
 * Clean up stale sessions (admin function)
 * POST /api/players/cleanup
 */
router.post('/cleanup', isAuthenticated, async (req, res) => {
  try {
    const userId = (req.user as any).id;
    apiLogger.warn('Stale sessions cleanup requested', { userId });
    
    // TODO: Add admin role check
    const cleanedCount = await playerService.cleanupStaleSessions();
    res.json(createSuccessResponse({ cleanedCount }, 'Stale sessions cleaned up successfully'));
  } catch (error) {
    apiLogger.error('Error cleaning up stale sessions', { userId: (req.user as any)?.id, error });
    res.status(500).json(handleError(error));
  }
});

export default router;
