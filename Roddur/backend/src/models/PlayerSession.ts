import { getSupabaseAdminClient, TABLES, type Database } from '../config/database';
import { dbLogger } from '../utils/logger';
import { DatabaseError, ValidationError } from '../utils/errorHandler';

type PlayerSession = Database['public']['Tables']['player_sessions']['Row'];
type PlayerSessionInsert = Database['public']['Tables']['player_sessions']['Insert'];
type PlayerSessionUpdate = Database['public']['Tables']['player_sessions']['Update'];

/**
 * PlayerSessionModel - Handles player session and cooldown management
 * Manages online status, cooldowns, and player activity tracking
 */
export class PlayerSessionModel {
  /**
   * Get player session by user ID
   * @param userId - User ID
   * @returns Player session or null if not found
   */
  async getByUserId(userId: string): Promise<PlayerSession | null> {
    try {
      const { data, error } = await getSupabaseAdminClient()
        .from(TABLES.PLAYER_SESSIONS)
        .select('*')
        .eq('user_id', userId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          // No rows found - this is expected for new users
          return null;
        }
        dbLogger.error('Error getting player session by user ID', { userId, error });
        throw new DatabaseError('Failed to get player session', error);
      }

      dbLogger.debug('Player session retrieved', { userId });
      return data;
    } catch (error) {
      dbLogger.error('Unexpected error getting player session', { userId, error });
      throw error;
    }
  }

  /**
   * Create new player session
   * @param userId - User ID
   * @returns Created player session or null if failed
   */
  async create(userId: string): Promise<PlayerSession | null> {
    try {
      const sessionData: PlayerSessionInsert = {
        user_id: userId,
        is_online: true,
        last_seen: new Date().toISOString(),
        can_update_at: new Date().toISOString(),
      };

      const { data, error } = await getSupabaseAdminClient()
        .from(TABLES.PLAYER_SESSIONS)
        .insert(sessionData)
        .select()
        .single();

      if (error) {
        dbLogger.error('Error creating player session', { userId, error });
        throw new DatabaseError('Failed to create player session', error);
      }

      dbLogger.info('Player session created', { userId, sessionId: data.id });
      return data;
    } catch (error) {
      dbLogger.error('Unexpected error creating player session', { userId, error });
      throw error;
    }
  }

  /**
   * Update player online status
   * @param userId - User ID
   * @param isOnline - Online status
   * @returns Updated player session or null if failed
   */
  async updateStatus(userId: string, isOnline: boolean): Promise<PlayerSession | null> {
    try {
      // Use upsert to maintain backward compatibility and avoid PGRST116
      // when a player_sessions row doesn't exist yet for a user.
      const now = new Date().toISOString();
      const { data, error } = await getSupabaseAdminClient()
        .from(TABLES.PLAYER_SESSIONS)
        .upsert(
          {
            user_id: userId,
            is_online: isOnline,
            last_seen: now,
            // Preserve existing can_update_at if row exists; onConflict ensures update
            // behavior. Providing a value here keeps semantics identical for new rows.
            can_update_at: now,
            updated_at: now
          },
          { onConflict: 'user_id' }
        )
        .select()
        .single();

      if (error) {
        dbLogger.error('Error updating player session status', { userId, isOnline, error });
        throw new DatabaseError('Failed to update player session status', error);
      }

      dbLogger.info('Player session status updated', { userId, isOnline });
      return data;
    } catch (error) {
      dbLogger.error('Unexpected error updating player session status', { userId, isOnline, error });
      throw error;
    }
  }

  /**
   * Update player cooldown
   * @param userId - User ID
   * @param canUpdateAt - When user can update again
   * @returns Updated player session or null if failed
   */
  async updateCooldown(userId: string, canUpdateAt: Date): Promise<PlayerSession | null> {
    try {
      const { data, error } = await getSupabaseAdminClient()
        .from(TABLES.PLAYER_SESSIONS)
        .update({
          can_update_at: canUpdateAt.toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq('user_id', userId)
        .select()
        .single();

      if (error) {
        dbLogger.error('Error updating player session cooldown', { userId, canUpdateAt, error });
        throw new DatabaseError('Failed to update player session cooldown', error);
      }

      dbLogger.info('Player session cooldown updated', { userId, canUpdateAt });
      return data;
    } catch (error) {
      dbLogger.error('Unexpected error updating player session cooldown', { userId, canUpdateAt, error });
      throw error;
    }
  }

  /**
   * Get count of online players
   * @returns Number of online players
   */
  async getOnlineCount(): Promise<number> {
    try {
      const { count, error } = await getSupabaseAdminClient()
        .from(TABLES.PLAYER_SESSIONS)
        .select('*', { count: 'exact', head: true })
        .eq('is_online', true);

      if (error) {
        dbLogger.error('Error getting online count', { error });
        throw new DatabaseError('Failed to get online count', error);
      }

      dbLogger.debug('Online count retrieved', { count: count || 0 });
      return count || 0;
    } catch (error) {
      dbLogger.error('Unexpected error getting online count', { error });
      throw error;
    }
  }

  /**
   * Get all online players
   * @returns Array of online player sessions
   */
  async getOnlineUsers(): Promise<PlayerSession[]> {
    try {
      const { data, error } = await getSupabaseAdminClient()
        .from(TABLES.PLAYER_SESSIONS)
        .select('*')
        .eq('is_online', true)
        .order('last_seen', { ascending: false });

      if (error) {
        dbLogger.error('Error getting online users', { error });
        throw new DatabaseError('Failed to get online users', error);
      }

      dbLogger.debug('Online users retrieved', { count: data?.length || 0 });
      return data || [];
    } catch (error) {
      dbLogger.error('Unexpected error getting online users', { error });
      throw error;
    }
  }

  /**
   * Check if user can make grid updates (cooldown check)
   * @param userId - User ID
   * @returns True if user can update, false if in cooldown
   */
  async canUserUpdate(userId: string): Promise<boolean> {
    try {
      const session = await this.getByUserId(userId);
      
      if (!session) {
        // New user, can update
        return true;
      }

      const now = new Date();
      const canUpdateAt = new Date(session.can_update_at);
      
      const canUpdate = now >= canUpdateAt;
      
      dbLogger.debug('Cooldown check', { 
        userId, 
        canUpdate, 
        now: now.toISOString(), 
        canUpdateAt: canUpdateAt.toISOString() 
      });
      
      return canUpdate;
    } catch (error) {
      dbLogger.error('Unexpected error checking user update permission', { userId, error });
      throw error;
    }
  }

  /**
   * Set cooldown for user
   * @param userId - User ID
   * @param cooldownMinutes - Cooldown duration in minutes
   * @returns Updated player session or null if failed
   */
  async setCooldown(userId: string, cooldownMinutes: number = 1): Promise<PlayerSession | null> {
    try {
      if (cooldownMinutes < 0 || cooldownMinutes > 60) {
        throw new ValidationError('Cooldown must be between 0 and 60 minutes');
      }

      const canUpdateAt = new Date();
      canUpdateAt.setMinutes(canUpdateAt.getMinutes() + cooldownMinutes);
      
      dbLogger.info('Setting cooldown', { userId, cooldownMinutes, until: canUpdateAt.toISOString() });
      return this.updateCooldown(userId, canUpdateAt);
    } catch (error) {
      dbLogger.error('Unexpected error setting cooldown', { userId, cooldownMinutes, error });
      throw error;
    }
  }

  /**
   * Clean up stale sessions (offline for more than 1 hour)
   * @returns Number of sessions cleaned up
   */
  async cleanupStaleSessions(): Promise<number> {
    try {
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();

      const { data, error } = await getSupabaseAdminClient()
        .from(TABLES.PLAYER_SESSIONS)
        .update({ is_online: false })
        .eq('is_online', true)
        .lt('last_seen', oneHourAgo)
        .select('id');

      if (error) {
        dbLogger.error('Error cleaning up stale sessions', { error });
        throw new DatabaseError('Failed to cleanup stale sessions', error);
      }

      const cleanedCount = data?.length || 0;
      dbLogger.info('Stale sessions cleaned up', { count: cleanedCount });
      return cleanedCount;
    } catch (error) {
      dbLogger.error('Unexpected error cleaning up stale sessions', { error });
      throw error;
    }
  }
}

export { type PlayerSession, type PlayerSessionInsert, type PlayerSessionUpdate };
