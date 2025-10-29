import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { UserService } from '../services/UserService';
import { authLogger } from '../utils/logger';
import { AppError } from '../utils/errorHandler';

const userService = new UserService();

// Configure Google OAuth Strategy
passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      callbackURL: `${process.env.BACKEND_URL || 'http://localhost:3000'}/auth/google/callback`,
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        authLogger.info('Google OAuth profile received', {
          id: profile.id,
          displayName: profile.displayName,
          emails: profile.emails?.length || 0,
          photos: profile.photos?.length || 0
        });

        // Use UserService to create or find user
        const user = await userService.createOrFindUser(profile);
        if (user) {
          authLogger.info('User successfully created/found', { userId: user.id });
          return done(null, user);
        } else {
          authLogger.error('Failed to create or find user - user is null');
          return done(new AppError('Failed to create or find user', 500, 'USER_CREATION_FAILED'), undefined);
        }
      } catch (error) {
        authLogger.error('Google OAuth error', { error });
        return done(error, undefined);
      }
    }
  )
);

// Serialize user for session
passport.serializeUser((user: any, done) => {
  done(null, user.id);
});

// Deserialize user from session
passport.deserializeUser(async (id: string, done) => {
  try {
    const user = await userService.findById(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

export default passport;
