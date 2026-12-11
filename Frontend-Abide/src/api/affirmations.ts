import { apiClient } from './client';

export const getDailyAffirmation = async () => {
  const { data } = await apiClient.get('/api/affirmations/daily');
  return data;
};

export const updateAffirmationPreference = async (preference: 'both' | 'spiritual' | 'general') => {
  const { data } = await apiClient.put(`/api/affirmations/preference?preference=${preference}`);
  return data;
};
