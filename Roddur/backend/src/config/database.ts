import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Lazy initialization to ensure environment variables are loaded
let supabase: SupabaseClient | null = null;
let supabaseAdmin: SupabaseClient | null = null;

/**
 * Get Supabase client with lazy initialization
 * This ensures environment variables are loaded before client creation
 */
export function getSupabaseClient(): SupabaseClient {
  if (!supabase) {
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
    
    if (!supabaseUrl || !supabaseAnonKey) {
      throw new Error('Missing required Supabase environment variables: SUPABASE_URL, SUPABASE_ANON_KEY');
    }
    
    supabase = createClient(supabaseUrl, supabaseAnonKey);
    console.log('✅ Supabase client initialized');
  }
  return supabase;
}

/**
 * Get Supabase admin client with lazy initialization
 * This client bypasses RLS for admin operations
 */
export function getSupabaseAdminClient(): SupabaseClient {
  if (!supabaseAdmin) {
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    
    if (!supabaseUrl || !supabaseServiceRoleKey) {
      throw new Error('Missing required Supabase environment variables: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY');
    }
    
    supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });
    console.log('✅ Supabase admin client initialized');
  }
  return supabaseAdmin;
}

// Export direct access for backward compatibility (but use functions above)
export { supabase, supabaseAdmin };

/**
 * Health check for database connections
 */
export async function checkDatabaseHealth(): Promise<{
  supabase: boolean;
  supabaseAdmin: boolean;
  error?: string;
}> {
  try {
    // Test regular client
    const { error: regularError } = await getSupabaseClient()
      .from('users')
      .select('id')
      .limit(1);
    
    // Test admin client
    const { error: adminError } = await getSupabaseAdminClient()
      .from('users')
      .select('id')
      .limit(1);
    
    return {
      supabase: !regularError,
      supabaseAdmin: !adminError,
      error: regularError?.message || adminError?.message
    };
  } catch (error) {
    return {
      supabase: false,
      supabaseAdmin: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

// Database table names
export const TABLES = {
  USERS: 'users',
  GRID_UPDATES: 'grid_updates',
  PLAYER_SESSIONS: 'player_sessions',
} as const;

// Database types
export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          google_id: string;
          username: string;
          email: string;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          google_id: string;
          username: string;
          email: string;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          google_id?: string;
          username?: string;
          email?: string;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      grid_updates: {
        Row: {
          id: string;
          user_id: string;
          position_x: number;
          position_y: number;
          character: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          position_x: number;
          position_y: number;
          character: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          position_x?: number;
          position_y?: number;
          character?: string;
          created_at?: string;
        };
      };
      player_sessions: {
        Row: {
          id: string;
          user_id: string;
          is_online: boolean;
          last_seen: string;
          can_update_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          is_online?: boolean;
          last_seen?: string;
          can_update_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          is_online?: boolean;
          last_seen?: string;
          can_update_at?: string;
        };
      };
    };
  };
}
