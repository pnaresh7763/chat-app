import { api } from './api';
import type { ApiResponse, AuthTokens, User } from '@/types';

export const authApi = {
  register: (payload: {
    email: string;
    username: string;
    password: string;
    fullName: string;
  }) => api.post<ApiResponse<{ user: User } & AuthTokens>>('/auth/register', payload),

  login: (payload: { email: string; password: string }) =>
    api.post<ApiResponse<{ user: User } & AuthTokens>>('/auth/login', payload),

  logout: (refreshToken?: string) =>
    api.post('/auth/logout', { refreshToken }),

  forgotPassword: (email: string) =>
    api.post('/auth/forgot-password', { email }),

  resetPassword: (token: string, password: string) =>
    api.post('/auth/reset-password', { token, password }),
};

export const userApi = {
  me: () => api.get<ApiResponse<User>>('/users/me'),
  updateProfile: (payload: Partial<Pick<User, 'fullName' | 'bio' | 'username'>>) =>
    api.patch<ApiResponse<User>>('/users/me', payload),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post('/users/me/change-password', { currentPassword, newPassword }),
  uploadAvatar: (file: File) => {
    const form = new FormData();
    form.append('avatar', file);
    return api.post<ApiResponse<User>>('/users/me/avatar', form);
  },
  search: (q: string, page = 1) =>
    api.get<ApiResponse<User[]>>('/users/search', { params: { q, page, limit: 20 } }),
  block: (userId: string) => api.post(`/users/${userId}/block`),
  unblock: (userId: string) => api.delete(`/users/${userId}/block`),
  blocked: () => api.get<ApiResponse<User[]>>('/users/blocked'),
};
