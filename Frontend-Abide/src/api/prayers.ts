import { apiClient } from './client';

export const createPrayer = async (prayer: { title: string; content?: string; urgency: string; reminder_enabled: boolean }) => {
  const { data } = await apiClient.post('/api/prayers', prayer);
  return data;
};

export const getPrayers = async (params?: { status?: string; page?: number; page_size?: number }) => {
  const { data } = await apiClient.get('/api/prayers', { params });
  return data;
};

export const getPrayerDetail = async (id: string) => {
  const { data } = await apiClient.get(`/api/prayers/${id}`);
  return data;
};

export const markPrayerAnswered = async (id: string, answerNote?: string) => {
  const { data } = await apiClient.post(`/api/prayers/${id}/mark-answered`, { answer_note: answerNote });
  return data;
};

export const updatePrayer = async (id: string, updateData: any) => {
  const { data } = await apiClient.put(`/api/prayers/${id}`, updateData);
  return data;
};

export const deletePrayer = async (id: string) => {
  const { data } = await apiClient.delete(`/api/prayers/${id}`);
  return data;
};

export const getPrayersSummary = async () => {
  const { data } = await apiClient.get('/api/prayers/analytics/summary');
  return data;
};
