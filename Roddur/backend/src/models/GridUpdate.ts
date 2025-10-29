import { getSupabaseAdminClient, TABLES, type Database } from '../config/database';
import { dbLogger } from '../utils/logger';
import { DatabaseError, ValidationError } from '../utils/errorHandler';

type GridUpdate = Database['public']['Tables']['grid_updates']['Row'];
type GridUpdateInsert = Database['public']['Tables']['grid_updates']['Insert'];
type GridUpdateUpdate = Database['public']['Tables']['grid_updates']['Update'];

/**
 * GridUpdateModel - Handles all grid update database operations
 * Manages the collaborative grid state and historical updates
 */
export class GridUpdateModel {
  /**
   * Get current grid state as a 2D array
   * @returns Object with position keys and character values
   */
  async getCurrentGrid(): Promise<Record<string, string>> {
    try {
      const { data, error } = await getSupabaseAdminClient()
        .from(TABLES.GRID_UPDATES)
        .select('position_x, position_y, character, created_at')
        .order('created_at', { ascending: false });

      if (error) {
        dbLogger.error('Error getting current grid', { error });
        throw new DatabaseError('Failed to get current grid', error);
      }

      // Convert to grid format: "x,y" -> character (latest update wins)
      const grid: Record<string, string> = {};
      data?.forEach(update => {
        const key = `${update.position_x},${update.position_y}`;
        // Only set if not already set (latest update wins)
        if (!grid[key]) {
          grid[key] = update.character;
        }
      });

      dbLogger.debug('Current grid retrieved', { cellCount: Object.keys(grid).length });
      return grid;
    } catch (error) {
      dbLogger.error('Unexpected error getting current grid', { error });
      throw error;
    }
  }

  /**
   * Get historical grid updates
   * @param limit - Maximum number of updates to return
   * @returns Array of grid updates
   */
  async getHistoricalUpdates(limit: number = 100): Promise<GridUpdate[]> {
    try {
      if (limit < 1 || limit > 1000) {
        throw new ValidationError('Limit must be between 1 and 1000');
      }

      const { data, error } = await getSupabaseAdminClient()
        .from(TABLES.GRID_UPDATES)
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) {
        dbLogger.error('Error getting historical updates', { limit, error });
        throw new DatabaseError('Failed to get historical updates', error);
      }

      dbLogger.debug('Historical updates retrieved', { count: data?.length || 0, limit });
      return data || [];
    } catch (error) {
      dbLogger.error('Unexpected error getting historical updates', { limit, error });
      throw error;
    }
  }

  /**
   * Update a specific grid cell
   * @param userId - User making the update
   * @param x - X coordinate (0-9)
   * @param y - Y coordinate (0-9)
   * @param character - Character to place
   * @returns Created grid update or null if failed
   */
  async updateCell(userId: string, x: number, y: number, character: string): Promise<GridUpdate | null> {
    try {
      // Validate inputs
      if (x < 0 || x >= 10 || y < 0 || y >= 10) {
        throw new ValidationError('Grid position must be between 0-9');
      }

      if (!character || character.length === 0) {
        throw new ValidationError('Character cannot be empty');
      }

      if (character.length > 10) {
        throw new ValidationError('Character too long (max 10 characters)');
      }

      const updateData: GridUpdateInsert = {
        user_id: userId,
        position_x: x,
        position_y: y,
        character: character.trim(),
        created_at: new Date().toISOString()
      };

      const { data, error } = await getSupabaseAdminClient()
        .from(TABLES.GRID_UPDATES)
        .insert(updateData)
        .select()
        .single();

      if (error) {
        dbLogger.error('Error updating grid cell', { userId, x, y, character, error });
        throw new DatabaseError('Failed to update grid cell', error);
      }

      dbLogger.info('Grid cell updated', { 
        userId, 
        position: `${x},${y}`, 
        character,
        updateId: data.id 
      });

      return data;
    } catch (error) {
      dbLogger.error('Unexpected error updating grid cell', { userId, x, y, character, error });
      throw error;
    }
  }

  /**
   * Get updates made by a specific user
   * @param userId - User ID
   * @returns Array of user's grid updates
   */
  async getUpdatesByUser(userId: string): Promise<GridUpdate[]> {
    try {
      const { data, error } = await getSupabaseAdminClient()
        .from(TABLES.GRID_UPDATES)
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) {
        dbLogger.error('Error getting updates by user', { userId, error });
        throw new DatabaseError('Failed to get updates by user', error);
      }

      dbLogger.debug('User updates retrieved', { userId, count: data?.length || 0 });
      return data || [];
    } catch (error) {
      dbLogger.error('Unexpected error getting updates by user', { userId, error });
      throw error;
    }
  }

  /**
   * Clear all grid updates (admin function)
   * @returns True if successful
   */
  async clearGrid(): Promise<boolean> {
    try {
      const { error } = await getSupabaseAdminClient()
        .from(TABLES.GRID_UPDATES)
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all rows

      if (error) {
        dbLogger.error('Error clearing grid', { error });
        throw new DatabaseError('Failed to clear grid', error);
      }

      dbLogger.info('Grid cleared successfully');
      return true;
    } catch (error) {
      dbLogger.error('Unexpected error clearing grid', { error });
      throw error;
    }
  }

  /**
   * Get grid statistics
   * @returns Grid statistics object
   */
  async getGridStats(): Promise<{
    totalUpdates: number;
    uniqueUsers: number;
    lastUpdate: string | null;
    gridCoverage: number;
  }> {
    try {
      const { data, error } = await getSupabaseAdminClient()
        .from(TABLES.GRID_UPDATES)
        .select('user_id, created_at, position_x, position_y');

      if (error) {
        dbLogger.error('Error getting grid stats', { error });
        throw new DatabaseError('Failed to get grid stats', error);
      }

      const updates = data || [];
      const uniqueUsers = new Set(updates.map(u => u.user_id)).size;
      const lastUpdate = updates.length > 0 
        ? updates.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0].created_at
        : null;
      
      // Calculate grid coverage (unique positions / 100)
      const uniquePositions = new Set(updates.map(u => `${u.position_x},${u.position_y}`)).size;
      const gridCoverage = Math.round((uniquePositions / 100) * 100);

      const stats = {
        totalUpdates: updates.length,
        uniqueUsers,
        lastUpdate,
        gridCoverage
      };

      dbLogger.debug('Grid stats retrieved', stats);
      return stats;
    } catch (error) {
      dbLogger.error('Unexpected error getting grid stats', { error });
      throw error;
    }
  }
}

export { type GridUpdate, type GridUpdateInsert, type GridUpdateUpdate };
