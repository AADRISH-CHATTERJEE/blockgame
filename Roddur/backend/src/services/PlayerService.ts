import { PlayerSessionModel, type PlayerSession } from '../models/PlayerSession';
import { apiLogger } from '../utils/logger';
import { ValidationError } from '../utils/errorHandler';

/**
 * PlayerService - Business logic for player management
 * Handles player sessions, online status, and cooldowns
 */
export class PlayerService {
  private playerSessionModel = new PlayerSessionModel();

  /**
   * Get count of online players
   * @returns Number of online players
   */
  async getOnlineCount(): Promise<number> {
    try {
      apiLogger.debug('Getting online player count');
      return await this.playerSessionModel.getOnlineCount();
    } catch (error) {
      apiLogger.error('Error getting online count', { error });
      throw error;
    }
  }

  /**
   * Get all online players
   * @returns Array of online player sessions
   */
  async getOnlineUsers(): Promise<PlayerSession[]> {
    try {
      apiLogger.debug('Getting online players');
      return await this.playerSessionModel.getOnlineUsers();
    } catch (error) {
      apiLogger.error('Error getting online players', { error });
      throw error;
    }
  }

  /**
   * Get player session by user ID
   * @param userId - User ID
   * @returns Player session or null if not found
   */
  async getPlayerSession(userId: string): Promise<PlayerSession | null> {
    try {
      apiLogger.debug('Getting player session', { userId });
      return await this.playerSessionModel.getByUserId(userId);
    } catch (error) {
      apiLogger.error('Error getting player session', { userId, error });
      throw error;
    }
  }

  /**
   * Update player online status
   * @param userId - User ID
   * @param isOnline - Online status
   * @returns Updated player session
   */
  async updatePlayerStatus(userId: string, isOnline: boolean): Promise<PlayerSession | null> {
    try {
      apiLogger.info('Updating player status', { userId, isOnline });
      const result = await this.playerSessionModel.updateStatus(userId, isOnline);
      apiLogger.info('Player status updated successfully', { userId, isOnline });
      return result;
    } catch (error) {
      apiLogger.error('Error updating player status', { userId, isOnline, error });
      throw error;
    }
  }

  /**
   * Create new player session
   * @param userId - User ID
   * @returns Created player session
   */
  async createPlayerSession(userId: string): Promise<PlayerSession | null> {
    try {
      apiLogger.info('Creating player session', { userId });
      const result = await this.playerSessionModel.create(userId);
      apiLogger.info('Player session created successfully', { userId });
      return result;
    } catch (error) {
      apiLogger.error('Error creating player session', { userId, error });
      throw error;
    }
  }

  /**
   * Set player cooldown
   * @param userId - User ID
   * @param cooldownMinutes - Cooldown duration in minutes
   * @returns Updated player session
   */
  async setPlayerCooldown(userId: string, cooldownMinutes: number = 1): Promise<PlayerSession | null> {
    try {
      if (cooldownMinutes < 0 || cooldownMinutes > 60) {
        throw new ValidationError('Cooldown must be between 0 and 60 minutes');
      }

      apiLogger.info('Setting player cooldown', { userId, cooldownMinutes });
      const result = await this.playerSessionModel.setCooldown(userId, cooldownMinutes);
      apiLogger.info('Player cooldown set successfully', { userId, cooldownMinutes });
      return result;
    } catch (error) {
      apiLogger.error('Error setting player cooldown', { userId, cooldownMinutes, error });
      throw error;
    }
  }

  /**
   * Check if user can make grid updates
   * @param userId - User ID
   * @returns True if user can update
   */
  async canUserUpdate(userId: string): Promise<boolean> {
    try {
      return await this.playerSessionModel.canUserUpdate(userId);
    } catch (error) {
      apiLogger.error('Error checking user update permission', { userId, error });
      throw error;
    }
  }

  /**
   * Ensure player session exists (create if not found)
   * @param userId - User ID
   * @returns Player session
   */
  async ensurePlayerSession(userId: string): Promise<PlayerSession | null> {
    try {
      apiLogger.debug('Ensuring player session exists', { userId });
      let session = await this.getPlayerSession(userId);
      
      if (!session) {
        apiLogger.info('Player session not found, creating new one', { userId });
        session = await this.createPlayerSession(userId);
      }
      
      return session;
    } catch (error) {
      apiLogger.error('Error ensuring player session', { userId, error });
      throw error;
    }
  }

  /**
   * Clean up stale sessions
   * @returns Number of sessions cleaned up
   */
  async cleanupStaleSessions(): Promise<number> {
    try {
      apiLogger.info('Cleaning up stale sessions');
      const cleanedCount = await this.playerSessionModel.cleanupStaleSessions();
      apiLogger.info('Stale sessions cleanup completed', { cleanedCount });
      return cleanedCount;
    } catch (error) {
      apiLogger.error('Error cleaning up stale sessions', { error });
      throw error;
    }
  }
}
