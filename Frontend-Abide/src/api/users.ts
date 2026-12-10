import { apiClient } from './client';

export const getMe = async () => {
  const { data } = await apiClient.get('/api/users/me');
  return data;
};

export const updateMe = async (updateData: any) => {
  const { data } = await apiClient.put('/api/users/me', updateData);
  return data;
};

export const updateTheme = async (theme: 'light' | 'dark' | 'blue') => {
  const { data } = await apiClient.put(`/api/users/me/theme?theme=${theme}`);
  return data;
};

export const changePassword = async (currentPassword: string, newPassword: string) => {
  const { data } = await apiClient.put('/api/users/me/password', {
    current_password: currentPassword,
    new_password: newPassword,
  });
  return data;
};

export const getUserStats = async () => {
  const { data } = await apiClient.get('/api/users/me/stats');
  return data;
};
