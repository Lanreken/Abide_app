import { apiClient } from './client';

export const createSermon = async (sermon: { title: string; preacher: string; date: string; season?: string; notes: string }) => {
  const { data } = await apiClient.post('/api/sermons', sermon);
  return data;
};

export const getSermons = async (params?: { page?: number; page_size?: number }) => {
  const { data } = await apiClient.get('/api/sermons', { params });
  return data;
};

export const getSermonDetail = async (id: string) => {
  const { data } = await apiClient.get(`/api/sermons/${id}`);
  return data;
};

export const updateSermon = async (id: string, updateData: any) => {
  const { data } = await apiClient.put(`/api/sermons/${id}`, updateData);
  return data;
};

export const deleteSermon = async (id: string) => {
  const { data } = await apiClient.delete(`/api/sermons/${id}`);
  return data;
};
