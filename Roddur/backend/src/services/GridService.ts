import { GridUpdateModel, type GridUpdate } from '../models/GridUpdate';
import { PlayerSessionModel } from '../models/PlayerSession';
import { apiLogger } from '../utils/logger';
import { ValidationError, RateLimitError } from '../utils/errorHandler';

/**
 * GridService - Business logic for grid management
 * Handles grid updates, cooldowns, and validation
 */
export class GridService {
  private gridUpdateModel = new GridUpdateModel();
  private playerSessionModel = new PlayerSessionModel();

  /**
   * Get current grid state
   * @returns Current grid state as key-value pairs
   */
  async getCurrentGrid(): Promise<Record<string, string>> {
    try {
      apiLogger.debug('Getting current grid state');
      return await this.gridUpdateModel.getCurrentGrid();
    } catch (error) {
      apiLogger.error('Error getting current grid', { error });
      throw error;
    }
  }

  /**
   * Get historical grid updates
   * @param limit - Maximum number of updates to return
   * @returns Array of historical updates
   */
  async getHistoricalUpdates(limit: number = 100): Promise<GridUpdate[]> {
    try {
      apiLogger.debug('Getting historical updates', { limit });
      return await this.gridUpdateModel.getHistoricalUpdates(limit);
    } catch (error) {
      apiLogger.error('Error getting historical updates', { limit, error });
      throw error;
    }
  }

  /**
   * Update a grid cell
   * @param userId - User making the update
   * @param x - X coordinate (0-9)
   * @param y - Y coordinate (0-9)
   * @param character - Character to place
   * @returns Created grid update
   */
  async updateCell(userId: string, x: number, y: number, character: string): Promise<GridUpdate> {
    try {
      apiLogger.info('Grid cell update requested', { userId, x, y, character });

      // Check if user has already made an update (one-time restriction)
      const userUpdates = await this.gridUpdateModel.getUpdatesByUser(userId);
      if (userUpdates.length > 0) {
        apiLogger.warn('User attempted update after already updating', { userId });
        throw new RateLimitError('You have already made an update. Each player can only update once.');
      }

      // Check if user can update (cooldown check)
      const canUpdate = await this.playerSessionModel.canUserUpdate(userId);
      if (!canUpdate) {
        apiLogger.warn('User attempted update during cooldown', { userId });
        throw new RateLimitError('You are in a cooldown period. Please wait before updating again.');
      }

      // Validate grid position
      if (x < 0 || x >= 10 || y < 0 || y >= 10) {
        throw new ValidationError('Grid position must be between 0-9');
      }

      // Validate character
      if (!character || character.trim().length === 0) {
        throw new ValidationError('Character cannot be empty');
      }

      if (character.length > 10) {
        throw new ValidationError('Character too long (max 10 characters)');
      }

      // Update the cell
      const update = await this.gridUpdateModel.updateCell(userId, x, y, character.trim());
      
      if (!update) {
        throw new Error('Failed to update grid cell');
      }

      // Set cooldown for user (1 minute) - this is for the extra feature
      await this.playerSessionModel.setCooldown(userId, 1);
      
      apiLogger.info('Grid cell updated successfully', { 
        userId, 
        position: `${x},${y}`, 
        character: character.trim(),
        updateId: update.id 
      });

      return update;
    } catch (error) {
      apiLogger.error('Error updating grid cell', { userId, x, y, character, error });
      throw error;
    }
  }

  /**
   * Get updates made by a specific user
   * @param userId - User ID
   * @returns Array of user's updates
   */
  async getUpdatesByUser(userId: string): Promise<GridUpdate[]> {
    try {
      apiLogger.debug('Getting updates by user', { userId });
      return await this.gridUpdateModel.getUpdatesByUser(userId);
    } catch (error) {
      apiLogger.error('Error getting updates by user', { userId, error });
      throw error;
    }
  }

  /**
   * Clear all grid updates (admin function)
   * @returns True if successful
   */
  async clearGrid(): Promise<boolean> {
    try {
      apiLogger.info('Clearing grid');
      const result = await this.gridUpdateModel.clearGrid();
      apiLogger.info('Grid cleared successfully');
      return result;
    } catch (error) {
      apiLogger.error('Error clearing grid', { error });
      throw error;
    }
  }

  /**
   * Check if user can make updates
   * @param userId - User ID
   * @returns True if user can update
   */
  async canUserUpdate(userId: string): Promise<boolean> {
    try {
      // Only check cooldown status (removed one-time restriction)
      const canUpdate = await this.playerSessionModel.canUserUpdate(userId);
      apiLogger.debug('User update permission check', { userId, canUpdate });
      return canUpdate;
    } catch (error) {
      apiLogger.error('Error checking user update permission', { userId, error });
      throw error;
    }
  }

  /**
   * Get grid statistics
   * @returns Grid statistics
   */
  async getGridStats(): Promise<{
    totalUpdates: number;
    uniqueUsers: number;
    lastUpdate: string | null;
    gridCoverage: number;
  }> {
    try {
      apiLogger.debug('Getting grid statistics');
      return await this.gridUpdateModel.getGridStats();
    } catch (error) {
      apiLogger.error('Error getting grid statistics', { error });
      throw error;
    }
  }
}
