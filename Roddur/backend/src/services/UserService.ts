import { UserModel, type User, type UserInsert } from '../models/User';
import { authLogger } from '../utils/logger';
import { AppError } from '../utils/errorHandler';

export class UserService {
  private userModel = new UserModel();

  async findById(id: string): Promise<User | null> {
    return this.userModel.findById(id);
  }

  async findByGoogleId(googleId: string): Promise<User | null> {
    return this.userModel.findByGoogleId(googleId);
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.userModel.findByEmail(email);
  }

  async createUser(userData: UserInsert): Promise<User | null> {
    return this.userModel.create(userData);
  }

  async updateUser(id: string, userData: Partial<UserInsert>): Promise<User | null> {
    return this.userModel.update(id, userData);
  }

  async linkGoogleAccount(id: string, googleId: string, avatarUrl?: string): Promise<User | null> {
    return this.userModel.linkGoogleAccount(id, googleId, avatarUrl);
  }

  async updateLastLogin(id: string): Promise<User | null> {
    return this.userModel.updateLastLogin(id);
  }

  /**
   * Create or find user from Google OAuth profile
   * @param googleProfile - Google OAuth profile data
   * @returns User object or null if failed
   */
  async createOrFindUser(googleProfile: {
    id: string;
    emails?: Array<{ value: string; verified?: boolean }>;
    displayName?: string;
    username?: string;
    photos?: Array<{ value: string }>;
  }): Promise<User | null> {
    try {
      authLogger.info('Processing Google OAuth profile', {
        id: googleProfile.id,
        email: googleProfile.emails?.[0]?.value,
        displayName: googleProfile.displayName,
        username: googleProfile.username
      });

      const googleId = googleProfile.id;
      const email = googleProfile.emails?.[0]?.value;
      const username = googleProfile.displayName || googleProfile.username || email?.split('@')[0];
      const avatarUrl = googleProfile.photos?.[0]?.value;

      if (!email) {
        authLogger.error('No email found in Google profile', { googleId });
        throw new AppError('No email found in Google profile', 400, 'MISSING_EMAIL');
      }

      authLogger.debug('Processing user with email', { email });

      // Check if user already exists by Google ID
      authLogger.debug('Checking for existing user by Google ID');
      let user = await this.findByGoogleId(googleId);
      if (user) {
        authLogger.info('Found existing user by Google ID', { userId: user.id });
        await this.updateLastLogin(user.id);
        return user;
      }

      // Check if user exists with same email
      authLogger.debug('Checking for existing user by email');
      user = await this.findByEmail(email);
      if (user) {
        authLogger.info('Found existing user by email, linking Google account', { userId: user.id });
        return this.linkGoogleAccount(user.id, googleId, avatarUrl);
      }

      // Create new user
      authLogger.info('Creating new user');
      const newUser = await this.createUser({
        google_id: googleId,
        email,
        username: username || 'User',
        avatar_url: avatarUrl,
      });

      if (newUser) {
        authLogger.info('Successfully created new user', { userId: newUser.id });
      } else {
        authLogger.error('Failed to create new user');
        throw new AppError('Failed to create new user', 500, 'USER_CREATION_FAILED');
      }

      return newUser;
    } catch (error) {
      authLogger.error('Error in createOrFindUser', { error });
      throw error;
    }
  }
}
