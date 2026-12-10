import { apiClient } from './client';

export const createReflection = async (reflection: { title?: string; content: string; emotions: string[] }) => {
  const { data } = await apiClient.post('/api/reflections', reflection);
  return data;
};

export const getReflections = async (params?: { page?: number; page_size?: number; emotion?: string }) => {
  const { data } = await apiClient.get('/api/reflections', { params });
  return data;
};

export const getReflectionDetail = async (id: string) => {
  const { data } = await apiClient.get(`/api/reflections/${id}`);
  return data;
};

export const updateReflection = async (id: string, updateData: any) => {
  const { data } = await apiClient.put(`/api/reflections/${id}`, updateData);
  return data;
};

export const deleteReflection = async (id: string) => {
  const { data } = await apiClient.delete(`/api/reflections/${id}`);
  return data;
};

export const getReflectionsSummary = async () => {
  const { data } = await apiClient.get('/api/reflections/analytics/summary');
  return data;
};
