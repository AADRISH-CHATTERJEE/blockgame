import React, { createContext, useContext, useState, useEffect, type ReactNode } from 'react';

interface User {
  id: string;
  googleId: string;
  email: string;
  username: string;
  avatarUrl?: string;
  createdAt: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  error: string | null;
  login: (user: User) => void;
  logout: () => void;
  checkAuth: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const login = (userData: User) => {
    setUser(userData);
    setError(null);
  };

  const logout = () => {
    setUser(null);
    setError(null);
  };

  const clearError = () => {
    setError(null);
  };

  const checkAuth = async () => {
    try {
      setError(null);
      console.log('🔍 Checking auth status...', { apiUrl: import.meta.env.VITE_API_URL });
      
      const response = await fetch(`${import.meta.env.VITE_API_URL}/auth/me`, {
        credentials: 'include',
      });
      
      console.log('📡 Auth response:', { status: response.status, ok: response.ok });
      
      if (response.ok) {
        const data = await response.json();
        console.log('📦 Auth data:', data);
        
        if (data.success && data.data) {
          console.log('✅ User authenticated:', data.data);
          setUser(data.data);
        } else {
          console.log('❌ Auth failed - no user data in response:', data);
          setUser(null);
        }
      } else {
        console.log('❌ Auth request failed:', response.status);
        setUser(null);
      }
    } catch (error) {
      console.error('❌ Auth check error:', error);
      setError('Failed to check authentication status');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    console.log('🚀 AuthContext useEffect triggered');
    
    // Check for OAuth success/error in URL parameters
    const urlParams = new URLSearchParams(window.location.search);
    const success = urlParams.get('success');
    const error = urlParams.get('error');
    
    console.log('🔍 AuthContext useEffect - URL params:', { success, error, fullUrl: window.location.href });
    
    // Always check auth status first
    const performAuthCheck = async () => {
      console.log('🔄 Starting auth check...');
      
      // If we have success parameter, clean up URL first, then check auth
      if (success === 'true') {
        console.log('✅ OAuth success detected, cleaning up URL...');
        window.history.replaceState({}, document.title, window.location.pathname);
        // Add a small delay to ensure the session is properly set
        setTimeout(async () => {
          await checkAuth();
        }, 100);
      } else if (error) {
        console.error('❌ OAuth error:', error);
        setError(`Authentication failed: ${error}`);
        window.history.replaceState({}, document.title, window.location.pathname);
        await checkAuth();
      } else {
        await checkAuth();
      }
    };
    
    performAuthCheck();
  }, []);

  const value = {
    user,
    loading,
    error,
    login,
    logout,
    checkAuth,
    clearError,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
