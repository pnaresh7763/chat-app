import { api } from './api';
import type { ApiResponse, Chat, Message } from '@/types';

export const chatApi = {
  list: (page = 1, q?: string) =>
    api.get<ApiResponse<Chat[]>>('/chats', { params: { page, limit: 40, q } }),

  get: (chatId: string) => api.get<ApiResponse<Chat>>(`/chats/${chatId}`),

  createPrivate: (userId: string) =>
    api.post<ApiResponse<Chat>>('/chats/private', { userId }),

  createGroup: (payload: { name: string; description?: string; memberIds: string[] }) =>
    api.post<ApiResponse<Chat>>('/chats/group', payload),

  updateGroup: (chatId: string, payload: { name?: string; description?: string | null }) =>
    api.patch<ApiResponse<Chat>>(`/chats/${chatId}`, payload),

  updateIcon: (chatId: string, file: File) => {
    const form = new FormData();
    form.append('icon', file);
    return api.post<ApiResponse<Chat>>(`/chats/${chatId}/icon`, form);
  },

  addMembers: (chatId: string, memberIds: string[]) =>
    api.post<ApiResponse<Chat>>(`/chats/${chatId}/members`, { memberIds }),

  removeMember: (chatId: string, memberId: string) =>
    api.delete<ApiResponse<Chat>>(`/chats/${chatId}/members/${memberId}`),

  leave: (chatId: string) => api.post(`/chats/${chatId}/leave`),
};

export const messageApi = {
  list: (chatId: string, page = 1, q?: string) =>
    api.get<ApiResponse<Message[]>>(`/messages/chat/${chatId}`, {
      params: { page, limit: 40, q },
    }),

  send: (payload: FormData | Record<string, unknown>) => {
    if (payload instanceof FormData) {
      return api.post<ApiResponse<Message>>('/messages', payload);
    }
    return api.post<ApiResponse<Message>>('/messages', payload);
  },

  edit: (messageId: string, content: string) =>
    api.patch<ApiResponse<Message>>(`/messages/${messageId}`, { content }),

  deleteForMe: (messageId: string) => api.delete(`/messages/${messageId}/me`),

  deleteForEveryone: (messageId: string) =>
    api.delete<ApiResponse<Message>>(`/messages/${messageId}/everyone`),

  react: (messageId: string, emoji: string) =>
    api.post<ApiResponse<Message>>(`/messages/${messageId}/react`, { emoji }),

  forward: (messageId: string, chatIds: string[]) =>
    api.post(`/messages/${messageId}/forward`, { chatIds }),

  markSeen: (chatId: string) => api.post(`/messages/chat/${chatId}/seen`),
};

export const notificationApi = {
  list: () => api.get('/notifications'),
  markAllRead: () => api.post('/notifications/read-all'),
};

export const uploadApi = {
  upload: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post('/uploads', form);
  },
};
