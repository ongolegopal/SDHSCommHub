import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../lib/api';

interface User {
  id: string;
  name: string;
  orgRole: string;
}

interface AuthState {
  token: string | null;
  user: User | null;
  isLoading: boolean;
  sendOtp: (identifier: string, orgId: string) => Promise<void>;
  verifyOtp: (identifier: string, otp: string, orgId: string, name?: string) => Promise<void>;
  loadSession: () => Promise<void>;
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  isLoading: true,

  loadSession: async () => {
    const token = await AsyncStorage.getItem('auth_token');
    const userRaw = await AsyncStorage.getItem('auth_user');
    if (token && userRaw) {
      set({ token, user: JSON.parse(userRaw), isLoading: false });
    } else {
      set({ isLoading: false });
    }
  },

  sendOtp: async (identifier, orgId) => {
    await api.post('/auth/send-otp', { identifier, orgId });
  },

  verifyOtp: async (identifier, otp, orgId, name) => {
    const res = await api.post<{ token: string; user: User }>(
      '/auth/verify-otp',
      { identifier, otp, orgId, name }
    );
    await AsyncStorage.setItem('auth_token', res.token);
    await AsyncStorage.setItem('auth_user', JSON.stringify(res.user));
    set({ token: res.token, user: res.user });
  },

  signOut: async () => {
    await AsyncStorage.multiRemove(['auth_token', 'auth_user']);
    set({ token: null, user: null });
  },
}));
