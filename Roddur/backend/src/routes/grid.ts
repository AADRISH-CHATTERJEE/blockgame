import express from 'express';
import { GridService } from '../services/GridService';
import { isAuthenticated } from '../middleware/auth';
import { apiLogger } from '../utils/logger';
import { createSuccessResponse, createErrorResponse, handleError, ValidationError, RateLimitError } from '../utils/errorHandler';

const router = express.Router();
const gridService = new GridService();

/**
 * Get current grid state
 * GET /api/grid
 */
router.get('/', async (req, res) => {
  try {
    apiLogger.debug('Grid state requested');
    const grid = await gridService.getCurrentGrid();
    res.json(createSuccessResponse(grid, 'Grid state retrieved successfully'));
  } catch (error) {
    apiLogger.error('Error getting grid state', { error });
    res.status(500).json(handleError(error));
  }
});

/**
 * Get historical grid updates
 * GET /api/grid/history?limit=100
 */
router.get('/history', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 100;
    
    if (limit < 1 || limit > 1000) {
      res.status(400).json(createErrorResponse(
        'Limit must be between 1 and 1000',
        400,
        'INVALID_LIMIT'
      ));
      return;
    }

    apiLogger.debug('Grid history requested', { limit });
    const updates = await gridService.getHistoricalUpdates(limit);
    res.json(createSuccessResponse(updates, 'Grid history retrieved successfully'));
  } catch (error) {
    apiLogger.error('Error getting grid history', { error });
    res.status(500).json(handleError(error));
  }
});

/**
 * Update a grid cell
 * POST /api/grid/update
 * Body: { x: number, y: number, character: string }
 */
router.post('/update', isAuthenticated, async (req, res) => {
  try {
    const { x, y, character } = req.body;
    const userId = (req.user as any).id;

    // Validate required fields
    if (x === undefined || y === undefined || !character) {
      res.status(400).json(createErrorResponse(
        'Missing required fields: x, y, character',
        400,
        'MISSING_FIELDS'
      ));
      return;
    }

    // Validate types
    if (typeof x !== 'number' || typeof y !== 'number' || typeof character !== 'string') {
      res.status(400).json(createErrorResponse(
        'Invalid field types: x and y must be numbers, character must be string',
        400,
        'INVALID_TYPES'
      ));
      return;
    }

    apiLogger.info('Grid cell update requested', { userId, x, y, character });
    const update = await gridService.updateCell(userId, x, y, character);
    
    res.json(createSuccessResponse(update, 'Grid cell updated successfully'));
  } catch (error) {
    apiLogger.error('Error updating grid cell', { error });
    
    if (error instanceof ValidationError) {
      res.status(400).json(handleError(error));
    } else if (error instanceof RateLimitError) {
      res.status(429).json(handleError(error));
    } else {
      res.status(500).json(handleError(error));
    }
  }
});

/**
 * Get updates made by current user
 * GET /api/grid/my-updates
 */
router.get('/my-updates', isAuthenticated, async (req, res) => {
  try {
    const userId = (req.user as any).id;
    apiLogger.debug('User updates requested', { userId });
    
    const updates = await gridService.getUpdatesByUser(userId);
    res.json(createSuccessResponse(updates, 'User updates retrieved successfully'));
  } catch (error) {
    apiLogger.error('Error getting user updates', { userId: (req.user as any)?.id, error });
    res.status(500).json(handleError(error));
  }
});

/**
 * Check if user can make updates
 * GET /api/grid/can-update
 */
router.get('/can-update', isAuthenticated, async (req, res) => {
  try {
    const userId = (req.user as any).id;
    apiLogger.debug('Update permission check requested', { userId });
    
    const canUpdate = await gridService.canUserUpdate(userId);
    res.json(createSuccessResponse({ canUpdate }, 'Update permission retrieved successfully'));
  } catch (error) {
    apiLogger.error('Error checking update permission', { userId: (req.user as any)?.id, error });
    res.status(500).json(handleError(error));
  }
});

/**
 * Get grid statistics
 * GET /api/grid/stats
 */
router.get('/stats', async (req, res) => {
  try {
    apiLogger.debug('Grid statistics requested');
    const stats = await gridService.getGridStats();
    res.json(createSuccessResponse(stats, 'Grid statistics retrieved successfully'));
  } catch (error) {
    apiLogger.error('Error getting grid statistics', { error });
    res.status(500).json(handleError(error));
  }
});

/**
 * Clear grid (admin function)
 * DELETE /api/grid
 */
router.delete('/', isAuthenticated, async (req, res) => {
  try {
    const userId = (req.user as any).id;
    apiLogger.warn('Grid clear requested', { userId });
    
    // TODO: Add admin role check
    const success = await gridService.clearGrid();
    
    if (success) {
      res.json(createSuccessResponse(null, 'Grid cleared successfully'));
    } else {
      res.status(500).json(createErrorResponse('Failed to clear grid', 500, 'CLEAR_FAILED'));
    }
  } catch (error) {
    apiLogger.error('Error clearing grid', { userId: (req.user as any)?.id, error });
    res.status(500).json(handleError(error));
  }
});

export default router;
