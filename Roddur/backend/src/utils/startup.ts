/**
 * Startup validation and initialization utilities
 */

import { checkDatabaseHealth } from '../config/database';
import { appLogger } from './logger';

export interface StartupStatus {
  database: boolean;
  environment: boolean;
  dependencies: boolean;
  errors: string[];
}

/**
 * Validate all startup requirements
 */
export async function validateStartup(): Promise<StartupStatus> {
  const errors: string[] = [];
  let database = false;
  let environment = true;
  let dependencies = true;

  // Check environment variables
  const requiredEnvVars = [
    'SUPABASE_URL',
    'SUPABASE_ANON_KEY',
    'SUPABASE_SERVICE_ROLE_KEY',
    'GOOGLE_CLIENT_ID',
    'GOOGLE_CLIENT_SECRET',
    'SESSION_SECRET'
  ];

  const missingEnvVars = requiredEnvVars.filter(varName => !process.env[varName]);
  if (missingEnvVars.length > 0) {
    environment = false;
    errors.push(`Missing environment variables: ${missingEnvVars.join(', ')}`);
  }

  // Check database connectivity
  try {
    const dbHealth = await checkDatabaseHealth();
    database = dbHealth.supabase && dbHealth.supabaseAdmin;
    
    if (!database) {
      errors.push(`Database connection failed: ${dbHealth.error || 'Unknown error'}`);
    }
  } catch (error) {
    database = false;
    errors.push(`Database health check failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  // Check Node.js version
  const nodeVersion = process.version;
  const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0]);
  if (majorVersion < 16) {
    dependencies = false;
    errors.push(`Node.js version ${nodeVersion} is not supported. Please use Node.js 16 or higher.`);
  }

  // Check available memory
  const totalMem = require('os').totalmem();
  const freeMem = require('os').freemem();
  const usedMem = totalMem - freeMem;
  const memUsagePercent = (usedMem / totalMem) * 100;

  if (memUsagePercent > 90) {
    appLogger.warn('High memory usage detected', { 
      totalMem: Math.round(totalMem / 1024 / 1024 / 1024),
      usedMem: Math.round(usedMem / 1024 / 1024 / 1024),
      usagePercent: Math.round(memUsagePercent)
    });
  }

  return {
    database,
    environment,
    dependencies,
    errors
  };
}

/**
 * Log startup status
 */
export function logStartupStatus(status: StartupStatus): void {
  const { database, environment, dependencies, errors } = status;
  
  appLogger.info('Startup validation completed', {
    database,
    environment,
    dependencies,
    errorCount: errors.length
  });

  if (errors.length > 0) {
    appLogger.error('Startup validation failed', { errors });
  } else {
    appLogger.info('All startup checks passed');
  }
}

/**
 * Check if the application is ready to serve requests
 */
export function isApplicationReady(status: StartupStatus): boolean {
  return status.database && status.environment && status.dependencies;
}


