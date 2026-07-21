import { io, type Socket } from 'socket.io-client';
import type { Message } from '@/types';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || undefined;

class SocketService {
  private socket: Socket | null = null;

  connect(token: string) {
    if (this.socket?.connected) return this.socket;

    this.socket = io(SOCKET_URL || '/', {
      path: '/socket.io',
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
    });

    return this.socket;
  }

  disconnect() {
    this.socket?.disconnect();
    this.socket = null;
  }

  get instance() {
    return this.socket;
  }

  joinChat(chatId: string) {
    this.socket?.emit('join_chat', chatId);
  }

  leaveChat(chatId: string) {
    this.socket?.emit('leave_chat', chatId);
  }

  sendMessage(payload: {
    chatId: string;
    content?: string;
    type?: string;
    replyToId?: string;
    mediaUrl?: string;
    mediaPublicId?: string;
    mediaMimeType?: string;
    mediaSize?: number;
  }) {
    this.socket?.emit('send_message', payload);
  }

  typing(chatId: string) {
    this.socket?.emit('typing', { chatId });
  }

  stopTyping(chatId: string) {
    this.socket?.emit('stop_typing', { chatId });
  }

  markSeen(chatId: string) {
    this.socket?.emit('message_seen', { chatId });
  }

  markDelivered(messageId: string, chatId: string) {
    this.socket?.emit('message_delivered', { messageId, chatId });
  }

  onReceiveMessage(handler: (message: Message) => void) {
    this.socket?.on('receive_message', handler);
  }

  onTyping(handler: (payload: { chatId: string; userId: string }) => void) {
    this.socket?.on('typing', handler);
  }

  onStopTyping(handler: (payload: { chatId: string; userId: string }) => void) {
    this.socket?.on('stop_typing', handler);
  }

  onOnlineUsers(handler: (users: string[]) => void) {
    this.socket?.on('online_users', handler);
  }

  onMessageSeen(handler: (payload: { chatId: string; userId: string }) => void) {
    this.socket?.on('message_seen', handler);
  }

  onNotification(handler: (payload: unknown) => void) {
    this.socket?.on('notification', handler);
  }

  offAll() {
    this.socket?.removeAllListeners();
  }
}

export const socketService = new SocketService();
