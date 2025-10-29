import express from 'express';
import { UserService } from '../services/UserService';
import { isAuthenticated } from '../middleware/auth';
import { apiLogger } from '../utils/logger';
import { createSuccessResponse, createErrorResponse, handleError, ValidationError } from '../utils/errorHandler';

const router = express.Router();
const userService = new UserService();

/**
 * Get current user profile
 * GET /api/users/me
 */
router.get('/me', isAuthenticated, async (req, res) => {
  try {
    const userId = (req.user as any).id;
    apiLogger.debug('User profile requested', { userId });
    
    const user = await userService.findById(userId);
    
    if (!user) {
      res.status(404).json(createErrorResponse(
        'User not found',
        404,
        'USER_NOT_FOUND'
      ));
      return;
    }
    
    res.json(createSuccessResponse(user, 'User profile retrieved successfully'));
  } catch (error) {
    apiLogger.error('Error getting user profile', { userId: (req.user as any)?.id, error });
    res.status(500).json(handleError(error));
  }
});

/**
 * Update current user profile
 * PUT /api/users/me
 * Body: { username?: string, avatar_url?: string }
 */
router.put('/me', isAuthenticated, async (req, res) => {
  try {
    const userId = (req.user as any).id;
    const { username, avatar_url } = req.body;

    // Validate input
    if (username !== undefined && (typeof username !== 'string' || username.trim().length === 0)) {
      res.status(400).json(createErrorResponse(
        'Username must be a non-empty string',
        400,
        'INVALID_USERNAME'
      ));
      return;
    }

    if (avatar_url !== undefined && (typeof avatar_url !== 'string' || !isValidUrl(avatar_url))) {
      res.status(400).json(createErrorResponse(
        'Avatar URL must be a valid URL',
        400,
        'INVALID_AVATAR_URL'
      ));
      return;
    }

    // Prepare update data
    const updateData: any = {};
    if (username !== undefined) updateData.username = username.trim();
    if (avatar_url !== undefined) updateData.avatar_url = avatar_url;

    if (Object.keys(updateData).length === 0) {
      res.status(400).json(createErrorResponse(
        'No valid fields to update',
        400,
        'NO_UPDATE_FIELDS'
      ));
      return;
    }

    apiLogger.info('User profile update requested', { userId, updateData });
    const updatedUser = await userService.updateUser(userId, updateData);
    
    if (!updatedUser) {
      res.status(404).json(createErrorResponse(
        'User not found',
        404,
        'USER_NOT_FOUND'
      ));
      return;
    }
    
    res.json(createSuccessResponse(updatedUser, 'User profile updated successfully'));
  } catch (error) {
    apiLogger.error('Error updating user profile', { userId: (req.user as any)?.id, error });
    res.status(500).json(handleError(error));
  }
});

/**
 * Get user by ID (public profile)
 * GET /api/users/:id
 */
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!isValidUUID(id)) {
      res.status(400).json(createErrorResponse(
        'Invalid user ID format',
        400,
        'INVALID_USER_ID'
      ));
      return;
    }

    apiLogger.debug('User profile by ID requested', { userId: id });
    const user = await userService.findById(id);
    
    if (!user) {
      res.status(404).json(createErrorResponse(
        'User not found',
        404,
        'USER_NOT_FOUND'
      ));
      return;
    }
    
    // Return public profile (exclude sensitive data)
    const publicProfile = {
      id: user.id,
      username: user.username,
      avatar_url: user.avatar_url,
      created_at: user.created_at,
      updated_at: user.updated_at
    };
    
    res.json(createSuccessResponse(publicProfile, 'User profile retrieved successfully'));
  } catch (error) {
    apiLogger.error('Error getting user by ID', { userId: req.params.id, error });
    res.status(500).json(handleError(error));
  }
});

/**
 * Get user's grid updates
 * GET /api/users/:id/updates
 */
router.get('/:id/updates', async (req, res) => {
  try {
    const { id } = req.params;
    const limit = parseInt(req.query.limit as string) || 50;
    
    if (!isValidUUID(id)) {
      res.status(400).json(createErrorResponse(
        'Invalid user ID format',
        400,
        'INVALID_USER_ID'
      ));
      return;
    }

    if (limit < 1 || limit > 200) {
      res.status(400).json(createErrorResponse(
        'Limit must be between 1 and 200',
        400,
        'INVALID_LIMIT'
      ));
      return;
    }

    apiLogger.debug('User updates requested', { userId: id, limit });
    
    // Check if user exists
    const user = await userService.findById(id);
    if (!user) {
      res.status(404).json(createErrorResponse(
        'User not found',
        404,
        'USER_NOT_FOUND'
      ));
      return;
    }
    
    // Get user's grid updates
    const { GridService } = await import('../services/GridService');
    const gridService = new GridService();
    const updates = await gridService.getUpdatesByUser(id);
    
    res.json(createSuccessResponse(updates, 'User updates retrieved successfully'));
  } catch (error) {
    apiLogger.error('Error getting user updates', { userId: req.params.id, error });
    res.status(500).json(handleError(error));
  }
});

/**
 * Get user statistics
 * GET /api/users/:id/stats
 */
router.get('/:id/stats', async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!isValidUUID(id)) {
      res.status(400).json(createErrorResponse(
        'Invalid user ID format',
        400,
        'INVALID_USER_ID'
      ));
      return;
    }

    apiLogger.debug('User stats requested', { userId: id });
    
    // Check if user exists
    const user = await userService.findById(id);
    if (!user) {
      res.status(404).json(createErrorResponse(
        'User not found',
        404,
        'USER_NOT_FOUND'
      ));
      return;
    }
    
    // Get user's grid updates for stats
    const { GridService } = await import('../services/GridService');
    const gridService = new GridService();
    const updates = await gridService.getUpdatesByUser(id);
    
    const stats = {
      totalUpdates: updates.length,
      firstUpdate: updates.length > 0 ? updates[updates.length - 1].created_at : null,
      lastUpdate: updates.length > 0 ? updates[0].created_at : null,
      uniquePositions: new Set(updates.map(u => `${u.position_x},${u.position_y}`)).size
    };
    
    res.json(createSuccessResponse(stats, 'User statistics retrieved successfully'));
  } catch (error) {
    apiLogger.error('Error getting user stats', { userId: req.params.id, error });
    res.status(500).json(handleError(error));
  }
});

// Helper functions
function isValidUUID(uuid: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
}

function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

export default router;
