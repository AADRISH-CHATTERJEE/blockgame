-- Grid Multiplayer Game Database Schema
-- Run this script in your Supabase SQL editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  google_id VARCHAR UNIQUE NOT NULL,
  username VARCHAR NOT NULL,
  email VARCHAR UNIQUE NOT NULL,
  avatar_url VARCHAR,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Grid updates table
CREATE TABLE IF NOT EXISTS grid_updates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  position_x INTEGER NOT NULL CHECK (position_x >= 0 AND position_x < 10),
  position_y INTEGER NOT NULL CHECK (position_y >= 0 AND position_y < 10),
  character VARCHAR(10) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(position_x, position_y)
);

-- Player sessions table
CREATE TABLE IF NOT EXISTS player_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE UNIQUE,
  is_online BOOLEAN DEFAULT true,
  last_seen TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  can_update_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_grid_updates_position ON grid_updates(position_x, position_y);
CREATE INDEX IF NOT EXISTS idx_grid_updates_created_at ON grid_updates(created_at);
CREATE INDEX IF NOT EXISTS idx_player_sessions_online ON player_sessions(is_online);
CREATE INDEX IF NOT EXISTS idx_player_sessions_user_id ON player_sessions(user_id);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger to automatically update updated_at
CREATE TRIGGER update_users_updated_at 
    BEFORE UPDATE ON users 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Row Level Security (RLS) policies
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE grid_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_sessions ENABLE ROW LEVEL SECURITY;

-- Users can read their own data
CREATE POLICY "Users can read own data" ON users
    FOR SELECT USING (auth.uid() = id);

-- Users can update their own data
CREATE POLICY "Users can update own data" ON users
    FOR UPDATE USING (auth.uid() = id);

-- Anyone can read grid updates (for the game)
CREATE POLICY "Anyone can read grid updates" ON grid_updates
    FOR SELECT USING (true);

-- Authenticated users can insert grid updates
CREATE POLICY "Authenticated users can insert grid updates" ON grid_updates
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- Users can update their own grid updates
CREATE POLICY "Users can update own grid updates" ON grid_updates
    FOR UPDATE USING (auth.uid() = user_id);

-- Users can delete their own grid updates
CREATE POLICY "Users can delete own grid updates" ON grid_updates
    FOR DELETE USING (auth.uid() = user_id);

-- Users can read their own player sessions
CREATE POLICY "Users can read own player sessions" ON player_sessions
    FOR SELECT USING (auth.uid() = user_id);

-- Users can update their own player sessions
CREATE POLICY "Users can update own player sessions" ON player_sessions
    FOR UPDATE USING (auth.uid() = user_id);

-- Users can insert their own player sessions
CREATE POLICY "Users can insert own player sessions" ON player_sessions
    FOR INSERT WITH CHECK (auth.uid() = user_id);
