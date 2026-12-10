import axios from 'axios';
import { getSecureItem, setSecureItem, deleteSecureItem } from './secureStore';
import { Platform } from 'react-native';

// For Android emulator, use 10.0.2.2, for iOS simulator use localhost
const DEV_API_URL =
  Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000';

export const apiClient = axios.create({
  baseURL: process.env.EXPO_PUBLIC_API_URL || DEV_API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor to add access token to requests
apiClient.interceptors.request.use(
  async (config) => {
    try {
      const token = await getSecureItem('access_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (error) {
      console.error('Error fetching token from SecureStore', error);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor to handle 401 Unauthorized and token refresh
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = await getSecureItem('refresh_token');
        if (!refreshToken) throw new Error('No refresh token available');

        const { data } = await axios.post(`${apiClient.defaults.baseURL}/api/auth/refresh`, {
          refresh_token: refreshToken,
        });

        const newAccessToken = data.access_token;
        const newRefreshToken = data.refresh_token;

        await setSecureItem('access_token', newAccessToken);
        if (newRefreshToken) {
          await setSecureItem('refresh_token', newRefreshToken);
        }

        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        // Refresh token failed, user must log in again
        await deleteSecureItem('access_token');
        await deleteSecureItem('refresh_token');
        // A state manager or event emitter should ideally be notified here to log the user out
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);
