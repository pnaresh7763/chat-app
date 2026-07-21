export type MessageType = 'TEXT' | 'IMAGE' | 'VIDEO' | 'AUDIO' | 'PDF' | 'VOICE' | 'SYSTEM';
export type ChatType = 'PRIVATE' | 'GROUP';
export type MessageStatusType = 'SENT' | 'DELIVERED' | 'SEEN';

export interface User {
  id: string;
  email: string;
  username: string;
  fullName: string;
  bio?: string | null;
  avatarUrl?: string | null;
  isOnline: boolean;
  lastSeen?: string | null;
  createdAt?: string;
}

export interface ChatMember {
  id: string;
  isAdmin: boolean;
  joinedAt: string;
  lastReadAt?: string | null;
  user: Pick<User, 'id' | 'username' | 'fullName' | 'avatarUrl' | 'isOnline' | 'lastSeen'>;
}

export interface MessageReaction {
  id: string;
  emoji: string;
  userId: string;
  user: Pick<User, 'id' | 'username' | 'fullName'>;
}

export interface MessageStatus {
  id: string;
  userId: string;
  status: MessageStatusType;
}

export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  type: MessageType;
  content?: string | null;
  mediaUrl?: string | null;
  mediaMimeType?: string | null;
  mediaSize?: number | null;
  replyToId?: string | null;
  forwardedFromId?: string | null;
  isEdited: boolean;
  deletedForAll: boolean;
  createdAt: string;
  updatedAt: string;
  sender: Pick<User, 'id' | 'username' | 'fullName' | 'avatarUrl'>;
  replyTo?: {
    id: string;
    content?: string | null;
    type: MessageType;
    mediaUrl?: string | null;
    sender: Pick<User, 'id' | 'username' | 'fullName'>;
  } | null;
  reactions: MessageReaction[];
  statuses: MessageStatus[];
}

export interface Chat {
  id: string;
  type: ChatType;
  name?: string | null;
  description?: string | null;
  avatarUrl?: string | null;
  createdById?: string | null;
  updatedAt: string;
  members: ChatMember[];
  unreadCount?: number;
  lastMessage?: Message | null;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
}
