import { create } from 'zustand';
import { getSecureItem, setSecureItem, deleteSecureItem } from '../api/secureStore';

export interface User {
  id: string;
  email: string;
  name: string;
  profile_picture_url?: string;
  bio?: string;
  theme?: 'light' | 'dark' | 'blue';
  preferences?: Record<string, any>;
  created_at?: string;
  last_login_at?: string;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  initialize: () => Promise<void>;
  setUser: (user: User | null) => void;
  login: (tokens: { access_token: string; refresh_token: string }, user: User) => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true, // Initially true while checking for existing tokens

  initialize: async () => {
    try {
      const accessToken = await getSecureItem('access_token');
      const refreshToken = await getSecureItem('refresh_token');

      if (accessToken && refreshToken) {
        set({ isAuthenticated: true });
      }
    } catch (error) {
      console.error('Error checking auth tokens:', error);
    } finally {
      set({ isLoading: false });
    }
  },

  setUser: (user) => set({ user, isAuthenticated: !!user }),

  login: async ({ access_token, refresh_token }, user) => {
    set({ isLoading: true });
    try {
      await setSecureItem('access_token', access_token);
      await setSecureItem('refresh_token', refresh_token);
      set({ user, isAuthenticated: true });
    } catch (error) {
      console.error('Error securely storing tokens:', error);
    } finally {
      set({ isLoading: false });
    }
  },

  logout: async () => {
    set({ isLoading: true });
    try {
      await deleteSecureItem('access_token');
      await deleteSecureItem('refresh_token');
      set({ user: null, isAuthenticated: false });
    } catch (error) {
      console.error('Error clearing secure store:', error);
    } finally {
      set({ isLoading: false });
    }
  },
}));
