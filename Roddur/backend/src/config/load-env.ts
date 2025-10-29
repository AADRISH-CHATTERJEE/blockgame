/**
 * Environment Configuration Loader
 * 
 * This module MUST be imported first in any application entry point
 * to ensure environment variables are loaded before any other modules
 * that depend on them.
 * 
 * Best Practice: Import this module as the very first import in app.ts
 */

import dotenv from 'dotenv';
import path from 'path';

// Define required environment variables
const REQUIRED_ENV_VARS = [
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'SESSION_SECRET'
] as const;

// Define optional environment variables with defaults
const OPTIONAL_ENV_VARS = {
  NODE_ENV: 'development',
  PORT: '3000',
  FRONTEND_URL: 'http://localhost:5173',
  BACKEND_URL: 'http://localhost:3000'
} as const;

/**
 * Load environment variables from multiple possible locations
 * This ensures the .env file is found regardless of where the app is run from
 */
function loadEnvironmentVariables(): boolean {
  const possiblePaths = [
    // Relative to this file
    path.resolve(__dirname, '../../.env'),
    // Relative to current working directory
    path.resolve(process.cwd(), '.env'),
    // Relative to current working directory in backend folder
    path.resolve(process.cwd(), 'backend/.env'),
    // Absolute path fallback
    path.resolve(process.cwd(), 'backend/.env')
  ];

  let envLoaded = false;
  let loadedFrom = '';

  for (const envPath of possiblePaths) {
    try {
      const result = dotenv.config({ path: envPath });
      if (!result.error) {
        envLoaded = true;
        loadedFrom = envPath;
        break;
      }
    } catch (error) {
      // Continue to next path
      continue;
    }
  }

  if (envLoaded) {
    console.log(`✅ Environment variables loaded from: ${loadedFrom}`);
  } else {
    console.warn('⚠️  No .env file found, using system environment variables only');
  }

  return envLoaded;
}

/**
 * Validate that all required environment variables are present
 */
function validateEnvironmentVariables(): void {
  const missingVars: string[] = [];
  
  for (const varName of REQUIRED_ENV_VARS) {
    if (!process.env[varName]) {
      missingVars.push(varName);
    }
  }

  if (missingVars.length > 0) {
    console.error('❌ Missing required environment variables:');
    missingVars.forEach(varName => {
      console.error(`   - ${varName}`);
    });
    console.error('\nPlease check your .env file or set these variables in your system.');
    console.error('Example .env file:');
    console.error('SUPABASE_URL=your_supabase_url');
    console.error('SUPABASE_ANON_KEY=your_supabase_key');
    console.error('GOOGLE_CLIENT_ID=your_google_client_id');
    console.error('GOOGLE_CLIENT_SECRET=your_google_client_secret');
    console.error('SESSION_SECRET=your_session_secret');
    process.exit(1);
  }
}

/**
 * Set default values for optional environment variables
 */
function setDefaultValues(): void {
  for (const [key, defaultValue] of Object.entries(OPTIONAL_ENV_VARS)) {
    if (!process.env[key]) {
      process.env[key] = defaultValue;
    }
  }
}

/**
 * Initialize environment configuration
 * This function should be called immediately when this module is imported
 */
function initializeEnvironment(): void {
  try {
    console.log('🔧 Initializing environment configuration...');
    
    // Load environment variables
    const envLoaded = loadEnvironmentVariables();
    
    // Set default values for optional variables
    setDefaultValues();
    
    // Validate required variables
    validateEnvironmentVariables();
    
    // Log successful initialization with debug info
    console.log('✅ Environment configuration initialized successfully');
    console.log(`   - Node Environment: ${process.env.NODE_ENV}`);
    console.log(`   - Port: ${process.env.PORT}`);
    console.log(`   - Frontend URL: ${process.env.FRONTEND_URL}`);
    console.log(`   - Supabase URL: ${process.env.SUPABASE_URL ? 'Set' : 'Missing'}`);
    console.log(`   - Supabase Keys: ${process.env.SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY ? 'Set' : 'Missing'}`);
    console.log(`   - Google OAuth: ${process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? 'Set' : 'Missing'}`);
    
  } catch (error) {
    console.error('❌ Failed to initialize environment configuration:', error);
    process.exit(1);
  }
}

// Initialize environment immediately when this module is imported
initializeEnvironment();

// Export a ready signal for other modules that might need to check if env is loaded
export const ENV_READY = true;

// Export environment validation function for runtime checks
export function isEnvironmentReady(): boolean {
  return ENV_READY && REQUIRED_ENV_VARS.every(varName => !!process.env[varName]);
}
