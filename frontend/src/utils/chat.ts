import { format, isToday, isYesterday } from 'date-fns';
import type { Chat, User } from '@/types';

export function formatMessageTime(date: string) {
  const d = new Date(date);
  if (isToday(d)) return format(d, 'HH:mm');
  if (isYesterday(d)) return 'Yesterday';
  return format(d, 'dd/MM/yyyy');
}

export function getChatTitle(chat: Chat, currentUserId?: string) {
  if (chat.type === 'GROUP') return chat.name || 'Group';
  const other = chat.members.find((m) => m.user.id !== currentUserId)?.user;
  return other?.fullName || other?.username || 'Chat';
}

export function getChatAvatar(chat: Chat, currentUserId?: string) {
  if (chat.type === 'GROUP') return chat.avatarUrl;
  return chat.members.find((m) => m.user.id !== currentUserId)?.user.avatarUrl;
}

export function getOtherUser(chat: Chat, currentUserId?: string): User | undefined {
  const member = chat.members.find((m) => m.user.id !== currentUserId);
  return member?.user as User | undefined;
}

export function initials(name: string) {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}
