import { getSupabaseClient, getSupabaseAdminClient, TABLES, type Database } from '../config/database';
import { dbLogger } from '../utils/logger';
import { DatabaseError, NotFoundError, ConflictError, handleError } from '../utils/errorHandler';

type User = Database['public']['Tables']['users']['Row'];
type UserInsert = Database['public']['Tables']['users']['Insert'];
type UserUpdate = Database['public']['Tables']['users']['Update'];

/**
 * UserModel - Handles all user-related database operations
 * Uses service role client to bypass RLS for server-side operations
 */
export class UserModel {
  /**
   * Find user by ID
   * @param id - User UUID
   * @returns User object or null if not found
   */
  async findById(id: string): Promise<User | null> {
    try {
      const { data, error } = await getSupabaseAdminClient()
        .from(TABLES.USERS)
        .select('*')
        .eq('id', id)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          // No rows found - this is expected for non-existent users
          return null;
        }
        dbLogger.error('Error finding user by ID', { id, error });
        throw new DatabaseError('Failed to find user by ID', error);
      }

      dbLogger.debug('User found by ID', { id });
      return data;
    } catch (error) {
      dbLogger.error('Unexpected error finding user by ID', { id, error });
      throw error;
    }
  }

  /**
   * Find user by Google ID
   * @param googleId - Google OAuth ID
   * @returns User object or null if not found
   */
  async findByGoogleId(googleId: string): Promise<User | null> {
    try {
      const { data, error } = await getSupabaseAdminClient()
        .from(TABLES.USERS)
        .select('*')
        .eq('google_id', googleId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          // No rows found - this is expected for new users
          return null;
        }
        dbLogger.error('Error finding user by Google ID', { googleId, error });
        throw new DatabaseError('Failed to find user by Google ID', error);
      }

      dbLogger.debug('User found by Google ID', { googleId });
      return data;
    } catch (error) {
      dbLogger.error('Unexpected error finding user by Google ID', { googleId, error });
      throw error;
    }
  }

  /**
   * Find user by email address
   * @param email - User email address
   * @returns User object or null if not found
   */
  async findByEmail(email: string): Promise<User | null> {
    try {
      const { data, error } = await getSupabaseAdminClient()
        .from(TABLES.USERS)
        .select('*')
        .eq('email', email)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          // No rows found - this is expected for new users
          return null;
        }
        dbLogger.error('Error finding user by email', { email, error });
        throw new DatabaseError('Failed to find user by email', error);
      }

      dbLogger.debug('User found by email', { email });
      return data;
    } catch (error) {
      dbLogger.error('Unexpected error finding user by email', { email, error });
      throw error;
    }
  }

  /**
   * Create a new user
   * @param userData - User data to insert
   * @returns Created user object or null if failed
   */
  async create(userData: UserInsert): Promise<User | null> {
    try {
      dbLogger.info('Creating new user', {
        google_id: userData.google_id,
        email: userData.email,
        username: userData.username
      });

      const { data, error } = await getSupabaseAdminClient()
        .from(TABLES.USERS)
        .insert(userData)
        .select()
        .single();

      if (error) {
        dbLogger.error('Error creating user', {
          code: error.code,
          message: error.message,
          details: error.details,
          hint: error.hint
        });
        throw new DatabaseError('Failed to create user', error);
      }

      dbLogger.info('User created successfully', { userId: data.id });
      return data;
    } catch (error) {
      dbLogger.error('Unexpected error creating user', { error });
      throw error;
    }
  }

  /**
   * Update user information
   * @param id - User UUID
   * @param userData - Data to update
   * @returns Updated user object or null if failed
   */
  async update(id: string, userData: UserUpdate): Promise<User | null> {
    try {
      const { data, error } = await getSupabaseAdminClient()
        .from(TABLES.USERS)
        .update({ ...userData, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        dbLogger.error('Error updating user', { id, error });
        throw new DatabaseError('Failed to update user', error);
      }

      dbLogger.debug('User updated successfully', { id });
      return data;
    } catch (error) {
      dbLogger.error('Unexpected error updating user', { id, error });
      throw error;
    }
  }

  /**
   * Link Google account to existing user
   * @param id - User UUID
   * @param googleId - Google OAuth ID
   * @param avatarUrl - Optional avatar URL
   * @returns Updated user object or null if failed
   */
  async linkGoogleAccount(id: string, googleId: string, avatarUrl?: string): Promise<User | null> {
    return this.update(id, {
      google_id: googleId,
      avatar_url: avatarUrl,
    });
  }

  /**
   * Update user's last login timestamp
   * @param id - User UUID
   * @returns Updated user object or null if failed
   */
  async updateLastLogin(id: string): Promise<User | null> {
    return this.update(id, {
      updated_at: new Date().toISOString(),
    });
  }
}

export { type User, type UserInsert, type UserUpdate };
