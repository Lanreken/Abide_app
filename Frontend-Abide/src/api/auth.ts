import { apiClient } from './client';

export const getGoogleLoginUrl = async (redirectUri?: string) => {
  const { data } = await apiClient.get('/api/auth/google/login', {
    params: { redirect_uri: redirectUri }
  });
  return data.auth_url;
};

export const getAppleLoginUrl = async (redirectUri?: string) => {
  const { data } = await apiClient.get('/api/auth/apple/login', {
    params: { redirect_uri: redirectUri }
  });
  return data.auth_url;
};

export const exchangeGoogleAuth = async (code: string, redirectUri?: string) => {
  const payload: any = { code };
  if (redirectUri) payload.redirect_uri = redirectUri;
  const { data } = await apiClient.post('/api/auth/oauth/google', payload);
  return data;
};

export const exchangeAppleAuth = async (code: string, redirectUri: string) => {
  const { data } = await apiClient.post('/api/auth/oauth/apple', {
    code,
    redirect_uri: redirectUri,
  });
  return data;
};

export const loginWithEmail = async (email: string, password: string) => {
  const { data } = await apiClient.post('/api/auth/login', {
    email,
    password,
  });
  return data;
};

export const registerWithEmail = async (email: string, password: string, name?: string) => {
  const { data } = await apiClient.post('/api/auth/register', {
    email,
    password,
    name,
  });
  return data;
};

export const forgotPassword = async (email: string) => {
  const { data } = await apiClient.post('/api/auth/forgot-password', { email });
  return data;
};

export const resetPassword = async (token: string, newPassword: string) => {
  const { data } = await apiClient.post('/api/auth/reset-password', {
    token,
    new_password: newPassword,
  });
  return data;
};
