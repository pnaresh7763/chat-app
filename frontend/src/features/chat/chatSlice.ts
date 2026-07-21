import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import { chatApi, messageApi } from '@/services/chat.api';
import type { Chat, Message } from '@/types';

interface ChatState {
  chats: Chat[];
  activeChatId: string | null;
  messages: Record<string, Message[]>;
  typing: Record<string, string[]>;
  onlineUsers: string[];
  loadingChats: boolean;
  loadingMessages: boolean;
  hasMoreMessages: Record<string, boolean>;
  messagePage: Record<string, number>;
  connectionStatus: 'connected' | 'disconnected' | 'connecting';
  searchQuery: string;
  error: string | null;
}

const initialState: ChatState = {
  chats: [],
  activeChatId: null,
  messages: {},
  typing: {},
  onlineUsers: [],
  loadingChats: false,
  loadingMessages: false,
  hasMoreMessages: {},
  messagePage: {},
  connectionStatus: 'disconnected',
  searchQuery: '',
  error: null,
};

export const fetchChats = createAsyncThunk(
  'chat/fetchChats',
  async (q: string | undefined, { rejectWithValue }) => {
    try {
      const { data } = await chatApi.list(1, q);
      return data.data;
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      return rejectWithValue(err.response?.data?.message ?? 'Failed to load chats');
    }
  }
);

export const fetchMessages = createAsyncThunk(
  'chat/fetchMessages',
  async (
    { chatId, page = 1, q }: { chatId: string; page?: number; q?: string },
    { rejectWithValue }
  ) => {
    try {
      const { data } = await messageApi.list(chatId, page, q);
      return { chatId, messages: data.data, page, meta: data.meta };
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      return rejectWithValue(err.response?.data?.message ?? 'Failed to load messages');
    }
  }
);

export const openPrivateChat = createAsyncThunk(
  'chat/openPrivate',
  async (userId: string, { rejectWithValue }) => {
    try {
      const { data } = await chatApi.createPrivate(userId);
      return data.data;
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      return rejectWithValue(err.response?.data?.message ?? 'Failed to open chat');
    }
  }
);

export const createGroupChat = createAsyncThunk(
  'chat/createGroup',
  async (
    payload: { name: string; description?: string; memberIds: string[] },
    { rejectWithValue }
  ) => {
    try {
      const { data } = await chatApi.createGroup(payload);
      return data.data;
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      return rejectWithValue(err.response?.data?.message ?? 'Failed to create group');
    }
  }
);

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    setActiveChat(state, action: PayloadAction<string | null>) {
      state.activeChatId = action.payload;
    },
    setSearchQuery(state, action: PayloadAction<string>) {
      state.searchQuery = action.payload;
    },
    setConnectionStatus(
      state,
      action: PayloadAction<'connected' | 'disconnected' | 'connecting'>
    ) {
      state.connectionStatus = action.payload;
    },
    setOnlineUsers(state, action: PayloadAction<string[]>) {
      state.onlineUsers = action.payload;
    },
    receiveMessage(state, action: PayloadAction<Message>) {
      const message = action.payload;
      const list = state.messages[message.chatId] ?? [];
      if (!list.some((m) => m.id === message.id)) {
        state.messages[message.chatId] = [...list, message];
      }

      const chatIndex = state.chats.findIndex((c) => c.id === message.chatId);
      if (chatIndex >= 0) {
        const chat = state.chats[chatIndex];
        const updated = {
          ...chat,
          lastMessage: message,
          updatedAt: message.createdAt,
          unreadCount:
            state.activeChatId === message.chatId
              ? 0
              : (chat.unreadCount ?? 0) + 1,
        };
        state.chats.splice(chatIndex, 1);
        state.chats.unshift(updated);
      }
    },
    updateMessage(state, action: PayloadAction<Message>) {
      const message = action.payload;
      const list = state.messages[message.chatId];
      if (!list) return;
      state.messages[message.chatId] = list.map((m) =>
        m.id === message.id ? message : m
      );
    },
    removeMessageLocal(state, action: PayloadAction<{ chatId: string; messageId: string }>) {
      const { chatId, messageId } = action.payload;
      state.messages[chatId] = (state.messages[chatId] ?? []).filter((m) => m.id !== messageId);
    },
    setTyping(
      state,
      action: PayloadAction<{ chatId: string; userId: string; isTyping: boolean }>
    ) {
      const { chatId, userId, isTyping } = action.payload;
      const current = new Set(state.typing[chatId] ?? []);
      if (isTyping) current.add(userId);
      else current.delete(userId);
      state.typing[chatId] = [...current];
    },
    clearUnread(state, action: PayloadAction<string>) {
      const chat = state.chats.find((c) => c.id === action.payload);
      if (chat) chat.unreadCount = 0;
    },
    upsertChat(state, action: PayloadAction<Chat>) {
      const existing = state.chats.findIndex((c) => c.id === action.payload.id);
      if (existing >= 0) state.chats[existing] = { ...state.chats[existing], ...action.payload };
      else state.chats.unshift(action.payload);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchChats.pending, (state) => {
        state.loadingChats = true;
      })
      .addCase(fetchChats.fulfilled, (state, action) => {
        state.loadingChats = false;
        state.chats = action.payload;
      })
      .addCase(fetchChats.rejected, (state, action) => {
        state.loadingChats = false;
        state.error = action.payload as string;
      })
      .addCase(fetchMessages.pending, (state) => {
        state.loadingMessages = true;
      })
      .addCase(fetchMessages.fulfilled, (state, action) => {
        state.loadingMessages = false;
        const { chatId, messages, page, meta } = action.payload;
        if (page === 1) {
          state.messages[chatId] = messages;
        } else {
          state.messages[chatId] = [...messages, ...(state.messages[chatId] ?? [])];
        }
        state.messagePage[chatId] = page;
        state.hasMoreMessages[chatId] = (meta?.page ?? 1) < (meta?.totalPages ?? 1);
      })
      .addCase(fetchMessages.rejected, (state, action) => {
        state.loadingMessages = false;
        state.error = action.payload as string;
      })
      .addCase(openPrivateChat.fulfilled, (state, action) => {
        const chat = action.payload;
        // Drop any older private chat with the same other participant
        if (chat.type === 'PRIVATE') {
          const memberIds = new Set(chat.members.map((m) => m.user.id));
          state.chats = state.chats.filter((c) => {
            if (c.id === chat.id || c.type !== 'PRIVATE') return true;
            const ids = c.members.map((m) => m.user.id);
            return !(ids.length === 2 && ids.every((id) => memberIds.has(id)));
          });
        }
        const existing = state.chats.findIndex((c) => c.id === chat.id);
        if (existing >= 0) state.chats[existing] = chat;
        else state.chats.unshift(chat);
        state.activeChatId = chat.id;
      })
      .addCase(createGroupChat.fulfilled, (state, action) => {
        state.chats.unshift(action.payload);
        state.activeChatId = action.payload.id;
      });
  },
});

export const {
  setActiveChat,
  setSearchQuery,
  setConnectionStatus,
  setOnlineUsers,
  receiveMessage,
  updateMessage,
  removeMessageLocal,
  setTyping,
  clearUnread,
  upsertChat,
} = chatSlice.actions;

export default chatSlice.reducer;
