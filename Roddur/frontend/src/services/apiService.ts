/**
 * API Service
 * 
 * Centralized service for all REST API calls to the backend
 */

import type { 
  ApiResponse, 
  GridHistoryResponse, 
  PlayerStatsResponse,
  GridState,
  GridUpdate,
  User
} from '../../../shared/types';
import { apiLogger } from './logger';

// ===== API CONFIGURATION =====
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const API_TIMEOUT = 10000; // 10 seconds

// ===== REQUEST INTERFACE =====
interface RequestConfig {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  endpoint: string;
  data?: any;
  headers?: Record<string, string>;
  timeout?: number;
}

// ===== API ERROR CLASS =====
class ApiError extends Error {
  public status: number;
  public statusText: string;
  public data?: any;

  constructor(
    message: string,
    status: number,
    statusText: string,
    data?: any
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.statusText = statusText;
    this.data = data;
  }
}

// ===== API SERVICE CLASS =====
class ApiService {
  private baseURL: string;
  private defaultTimeout: number;

  constructor() {
    this.baseURL = API_BASE_URL;
    this.defaultTimeout = API_TIMEOUT;
    apiLogger.info('API Service initialized', { baseURL: this.baseURL });
  }

  /**
   * Make HTTP request with error handling and timeout
   */
  private async request<T>(config: RequestConfig): Promise<T> {
    const { method, endpoint, data, headers = {}, timeout = this.defaultTimeout } = config;
    const url = `${this.baseURL}${endpoint}`;
    
    const requestConfig: RequestInit = {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      credentials: 'include', // Important for session-based auth
    };

    if (data && (method === 'POST' || method === 'PUT')) {
      requestConfig.body = JSON.stringify(data);
    }

    apiLogger.debug('Making API request', { method, url, hasData: !!data });

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      const response = await fetch(url, {
        ...requestConfig,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      // Handle non-JSON responses
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        if (response.ok) {
          return {} as T;
        }
        throw new ApiError(
          `Unexpected response format: ${contentType}`,
          response.status,
          response.statusText
        );
      }

      const result = await response.json();

      if (!response.ok) {
        apiLogger.error('API request failed', {
          status: response.status,
          statusText: response.statusText,
          error: result
        });
        
        throw new ApiError(
          result.message || `HTTP ${response.status}: ${response.statusText}`,
          response.status,
          response.statusText,
          result
        );
      }

      apiLogger.debug('API request successful', { status: response.status });
      return result;

    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }

      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          apiLogger.error('API request timeout', { url, timeout });
          throw new ApiError('Request timeout', 408, 'Request Timeout');
        }
        
        apiLogger.error('API request error', { error: error.message, url });
        throw new ApiError(
          `Network error: ${error.message}`,
          0,
          'Network Error'
        );
      }

      apiLogger.error('Unknown API error', { error });
      throw new ApiError('Unknown error occurred', 0, 'Unknown Error');
    }
  }

  // ===== GRID API METHODS =====

  /**
   * Get current grid state
   */
  async getCurrentGrid(): Promise<GridState> {
    try {
      const response = await this.request<ApiResponse<GridState>>({
        method: 'GET',
        endpoint: '/api/grid',
      });

      return response.data || {};
    } catch (error) {
      apiLogger.error('Failed to get current grid', { error });
      throw error;
    }
  }

  /**
   * Get grid history
   */
  async getGridHistory(page: number = 1, limit: number = 50): Promise<GridHistoryResponse> {
    try {
      const response = await this.request<ApiResponse<GridHistoryResponse>>({
        method: 'GET',
        endpoint: `/api/grid/history?page=${page}&limit=${limit}`,
      });

      return response.data || { updates: [], total: 0, page, limit };
    } catch (error) {
      apiLogger.error('Failed to get grid history', { error, page, limit });
      throw error;
    }
  }

  /**
   * Update grid cell
   */
  async updateGridCell(x: number, y: number, character: string): Promise<void> {
    try {
      await this.request<ApiResponse<void>>({
        method: 'POST',
        endpoint: '/api/grid/update',
        data: { x, y, character },
      });

      apiLogger.info('Grid cell updated successfully', { x, y, character });
    } catch (error) {
      apiLogger.error('Failed to update grid cell', { error, x, y, character });
      throw error;
    }
  }

  /**
   * Check if user can update grid
   */
  async canUserUpdate(): Promise<boolean> {
    try {
      const response = await this.request<ApiResponse<{ canUpdate: boolean }>>({
        method: 'GET',
        endpoint: '/api/grid/can-update',
      });

      return response.data?.canUpdate || false;
    } catch (error) {
      apiLogger.error('Failed to check user update permission', { error });
      return false;
    }
  }

  /**
   * Get grid statistics
   */
  async getGridStats(): Promise<{ totalCells: number; occupiedCells: number; lastUpdate: string | null }> {
    try {
      const response = await this.request<ApiResponse<{ totalCells: number; occupiedCells: number; lastUpdate: string | null }>>({
        method: 'GET',
        endpoint: '/api/grid/stats',
      });

      return response.data || { totalCells: 0, occupiedCells: 0, lastUpdate: null };
    } catch (error) {
      apiLogger.error('Failed to get grid stats', { error });
      throw error;
    }
  }

  // ===== PLAYER API METHODS =====

  /**
   * Get online player count
   */
  async getOnlinePlayerCount(): Promise<number> {
    try {
      const response = await this.request<ApiResponse<{ count: number }>>({
        method: 'GET',
        endpoint: '/api/players/online',
      });

      return response.data?.count || 0;
    } catch (error) {
      apiLogger.error('Failed to get online player count', { error });
      return 0;
    }
  }

  /**
   * Get online players list
   */
  async getOnlinePlayers(): Promise<User[]> {
    try {
      const response = await this.request<ApiResponse<User[]>>({
        method: 'GET',
        endpoint: '/api/players/online-list',
      });

      return response.data || [];
    } catch (error) {
      apiLogger.error('Failed to get online players', { error });
      return [];
    }
  }

  /**
   * Get current player session
   */
  async getPlayerSession(): Promise<PlayerStatsResponse> {
    try {
      const response = await this.request<ApiResponse<PlayerStatsResponse>>({
        method: 'GET',
        endpoint: '/api/players/me',
      });

      return response.data || {
        totalUpdates: 0,
        lastUpdate: null,
        isOnline: false,
        canUpdate: false,
      };
    } catch (error) {
      apiLogger.error('Failed to get player session', { error });
      throw error;
    }
  }

  /**
   * Update player status
   */
  async updatePlayerStatus(isOnline: boolean): Promise<void> {
    try {
      await this.request<ApiResponse<void>>({
        method: 'PUT',
        endpoint: '/api/players/status',
        data: { isOnline },
      });

      apiLogger.info('Player status updated', { isOnline });
    } catch (error) {
      apiLogger.error('Failed to update player status', { error, isOnline });
      throw error;
    }
  }

  // ===== USER API METHODS =====

  /**
   * Get current user info
   */
  async getCurrentUser(): Promise<User | null> {
    try {
      const response = await this.request<ApiResponse<User>>({
        method: 'GET',
        endpoint: '/api/users/me',
      });

      return response.data || null;
    } catch (error) {
      apiLogger.error('Failed to get current user', { error });
      return null;
    }
  }

  /**
   * Update user profile
   */
  async updateUserProfile(updates: Partial<User>): Promise<User> {
    try {
      const response = await this.request<ApiResponse<User>>({
        method: 'PUT',
        endpoint: '/api/users/me',
        data: updates,
      });

      apiLogger.info('User profile updated', { updates });
      return response.data!;
    } catch (error) {
      apiLogger.error('Failed to update user profile', { error, updates });
      throw error;
    }
  }

  /**
   * Get user by ID
   */
  async getUserById(userId: string): Promise<User | null> {
    try {
      const response = await this.request<ApiResponse<User>>({
        method: 'GET',
        endpoint: `/api/users/${userId}`,
      });

      return response.data || null;
    } catch (error) {
      apiLogger.error('Failed to get user by ID', { error, userId });
      return null;
    }
  }

  /**
   * Get user's grid updates
   */
  async getUserUpdates(userId: string, page: number = 1, limit: number = 50): Promise<GridUpdate[]> {
    try {
      const response = await this.request<ApiResponse<GridUpdate[]>>({
        method: 'GET',
        endpoint: `/api/users/${userId}/updates?page=${page}&limit=${limit}`,
      });

      return response.data || [];
    } catch (error) {
      apiLogger.error('Failed to get user updates', { error, userId, page, limit });
      return [];
    }
  }

  // ===== UTILITY METHODS =====

  /**
   * Check if API is available
   */
  async checkHealth(): Promise<boolean> {
    try {
      const response = await this.request<{ status: string }>({
        method: 'GET',
        endpoint: '/health',
        timeout: 5000, // Shorter timeout for health check
      });

      return response.status === 'OK';
    } catch (error) {
      apiLogger.warn('API health check failed', { error });
      return false;
    }
  }

  /**
   * Get API base URL
   */
  getBaseURL(): string {
    return this.baseURL;
  }

  /**
   * Set custom timeout for requests
   */
  setTimeout(timeout: number): void {
    this.defaultTimeout = timeout;
  }
}

// Create singleton instance
export const apiService = new ApiService();

// Export error class for external use
export { ApiError };
