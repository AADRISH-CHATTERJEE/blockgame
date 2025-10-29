// CRITICAL: Import environment configuration FIRST
// This ensures all environment variables are loaded before any other modules
import './config/load-env';

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import session from 'express-session';
import passport from './config/passport';
import { UserService } from './services/UserService';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';

const app = express();
const isProduction = (process.env.NODE_ENV || 'development') === 'production';

// When behind a proxy (Render), trust proxy so secure cookies work
if (isProduction) {
  app.set('trust proxy', 1);
}
const server = createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

const PORT = process.env.PORT || 3000;

// Basic middleware
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Session configuration with explicit MemoryStore
const MemoryStore = require('memorystore')(session);
const sessionStore = new MemoryStore({
  checkPeriod: 86400000, // prune expired entries every 24h
});

const sessionConfig = session({
  store: sessionStore,
  secret: process.env.SESSION_SECRET || 'your-secret-key-change-in-production',
  resave: false,
  saveUninitialized: true, // CRITICAL: Allow session creation before authentication
  rolling: true, // Refresh session on each request
  cookie: {
    secure: isProduction, // secure cookies in production (requires HTTPS)
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    sameSite: isProduction ? 'none' : 'lax', // 'none' for cross-site in production
  },
  name: 'grid-game-session', // Custom session name to avoid conflicts
});

app.use(sessionConfig);

// Make session store accessible to Socket.IO
app.set('sessionStore', sessionStore);

// Initialize Passport
app.use(passport.initialize());
app.use(passport.session());

// Test endpoint to check session
app.get('/test-session', (req, res) => {
  res.json({
    isAuthenticated: req.isAuthenticated(),
    user: req.user || null,
    session: req.session || null,
    cookies: req.headers.cookie || null
  });
});

// Health check endpoint with database status
app.get('/health', async (req, res) => {
  try {
    const { checkDatabaseHealth } = await import('./config/database');
    const dbHealth = await checkDatabaseHealth();
    
    const health = {
      status: 'OK',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      database: dbHealth,
      memory: {
        used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
        total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
        external: Math.round(process.memoryUsage().external / 1024 / 1024)
      },
      environment: process.env.NODE_ENV || 'development'
    };
    
    // If database is not healthy, return 503
    if (!dbHealth.supabase || !dbHealth.supabaseAdmin) {
      res.status(503).json({
        ...health,
        status: 'DEGRADED',
        message: 'Database connection issues detected'
      });
      return;
    }
    
    res.json(health);
  } catch (error) {
    res.status(503).json({
      status: 'ERROR',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Import middleware and routes
import { globalErrorHandler, notFoundHandler, requestLogger, rateLimiter } from './middleware/errorHandler';
import authRoutes from './routes/auth';
import gridRoutes from './routes/grid';
import playerRoutes from './routes/players';
import userRoutes from './routes/users';

// Additional middleware
app.use(requestLogger);
app.use(rateLimiter(60000, 1000)); // 1000 requests per minute

// API routes
app.use('/auth', authRoutes);
app.use('/api/grid', gridRoutes);
app.use('/api/players', playerRoutes);
app.use('/api/users', userRoutes);

// Socket.IO connection handling with game logic
import { SocketService } from './socket/socketService';
import { extractSessionId } from './utils/sessionManager';

const socketUserService = new UserService();

// Configure Socket.IO middleware - allow connections, authenticate later
io.use((socket, next) => {
  const req = socket.handshake as any;
  
  console.log('🔍 Socket.IO middleware - analyzing connection:', {
    socketId: socket.id,
    hasCookies: !!req.headers.cookie,
    cookies: req.headers.cookie
  });
  
  // Always allow connection, we'll authenticate in the socket handlers
  if (req.headers.cookie) {
    // Parse session ID from cookies
    const rawSessionId = req.headers.cookie
      .split(';')
      .find((cookie: string) => cookie.trim().startsWith('grid-game-session='))
      ?.split('=')[1];
    
    console.log('🍪 Raw session ID from cookie:', rawSessionId);
    
    if (rawSessionId) {
      // Extract the base session ID using our robust extraction function
      const baseSessionId = extractSessionId(rawSessionId);
      console.log('🔓 Extracted base session ID:', baseSessionId);
      
      // Get the Express session store
      const sessionStore = app.get('sessionStore');
      
      if (sessionStore) {
        // Use Express session store to get the session
        sessionStore.get(baseSessionId, async (err: any, session: any) => {
          if (err) {
            console.error('❌ Session store error:', err);
            next();
            return;
          }
          
          console.log('📋 Session lookup result:', {
            rawSessionId,
            baseSessionId,
            foundInStore: !!session,
            sessionKeys: session ? Object.keys(session) : [],
            hasPassport: !!(session?.passport),
            hasUser: !!(session?.passport?.user)
          });
          
          if (session) {
            // Backward-compat: if passport.user is a string (serialized id), hydrate full user
            try {
              const passportUser = session.passport?.user;
              if (passportUser && typeof passportUser === 'string') {
                const hydrated = await socketUserService.findById(passportUser);
                if (hydrated) {
                  session.passport.user = { id: hydrated.id, username: hydrated.username };
                }
              }
            } catch (hydrateError) {
              console.log('⚠️ Failed to hydrate socket user from session:', hydrateError instanceof Error ? hydrateError.message : 'Unknown error');
            }

            (socket.handshake as any).session = session;
            console.log('✅ Session attached to socket:', {
              socketId: socket.id,
              userId: session.passport?.user?.id,
              username: session.passport?.user?.username
            });
          } else {
            console.log('⚠️ No session found in store for socket:', socket.id);
          }
          
          // Always allow connection - authentication happens in handlers
          next();
        });
      } else {
        console.log('⚠️ No session store available');
        next();
      }
    } else {
      console.log('⚠️ No session cookie found for socket:', socket.id);
      next();
    }
  } else {
    console.log('⚠️ No cookies found for socket:', socket.id);
    next();
  }
});

// Initialize socket service
const socketService = new SocketService(io);

// 404 handler (must be before error handler)
app.use(notFoundHandler);

// Global error handler (must be last)
app.use(globalErrorHandler);

// Server management with graceful shutdown
let isShuttingDown = false;

// Graceful shutdown handler
function gracefulShutdown(signal: string) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  
  console.log(`\n🛑 Received ${signal}. Starting graceful shutdown...`);
  
  server.close((err) => {
    if (err) {
      console.error('❌ Error during server shutdown:', err);
      process.exit(1);
    }
    
    console.log('✅ Server closed successfully');
    process.exit(0);
  });
  
  // Force close after 10 seconds
  setTimeout(() => {
    console.error('❌ Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
}

// Handle different termination signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGUSR2', () => gracefulShutdown('SIGUSR2')); // For nodemon

// Enhanced server startup with validation
async function startServer(): Promise<void> {
  try {
    // Validate startup requirements
    const { validateStartup, logStartupStatus, isApplicationReady } = await import('./utils/startup');
    const startupStatus = await validateStartup();
    logStartupStatus(startupStatus);

    if (!isApplicationReady(startupStatus)) {
      console.error('❌ Application startup validation failed. Please check the errors above.');
      process.exit(1);
    }

    server.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`📱 Frontend URL: ${process.env.FRONTEND_URL || 'http://localhost:5173'}`);
      console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`🔗 OAuth Callback: ${process.env.BACKEND_URL || 'http://localhost:3000'}/auth/google/callback`);
    }).on('error', (err: any) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`❌ Port ${PORT} is already in use. Please:`);
      console.error(`   1. Kill the process using port ${PORT}: netstat -ano | findstr :${PORT}`);
      console.error(`   2. Or change the PORT in your .env file`);
      console.error(`   3. Or wait for the port to be released`);
      
      // Try to find and suggest the PID
      const { exec } = require('child_process');
      exec(`netstat -ano | findstr :${PORT}`, (error: any, stdout: string) => {
        if (!error && stdout) {
          const lines = stdout.trim().split('\n');
          if (lines.length > 0) {
            const pid = lines[0].split(/\s+/).pop();
            if (pid) {
              console.error(`   💡 Process ID: ${pid} (run: taskkill /PID ${pid} /F)`);
            }
          }
        }
      });
    } else {
      console.error('❌ Server error:', err);
    }
    process.exit(1);
  });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

// Start the server
startServer().catch((error) => {
  console.error('❌ Startup error:', error);
  process.exit(1);
});

export { app, io, server };
