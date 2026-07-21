import { useEffect, useMemo, useState } from 'react';
import {
  LogOut,
  MessageSquarePlus,
  Moon,
  Search,
  Sun,
  Users,
  Volume2,
  VolumeX,
  UserRound,
} from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { ChatListSkeleton } from '@/components/ui/Skeleton';
import { useAppDispatch, useAppSelector } from '@/hooks/useAppDispatch';
import { logout } from '@/features/auth/authSlice';
import {
  fetchChats,
  setActiveChat,
  setSearchQuery,
} from '@/features/chat/chatSlice';
import {
  setShowNewChat,
  setShowNewGroup,
  setShowProfile,
  toggleSound,
  toggleTheme,
} from '@/features/ui/uiSlice';
import { formatMessageTime, getChatAvatar, getChatTitle } from '@/utils/chat';

export function Sidebar() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const { chats, loadingChats, activeChatId, searchQuery, connectionStatus, typing } =
    useAppSelector((s) => s.chat);
  const { theme, soundEnabled } = useAppSelector((s) => s.ui);
  const [localQuery, setLocalQuery] = useState(searchQuery);

  useEffect(() => {
    dispatch(fetchChats(undefined));
  }, [dispatch]);

  useEffect(() => {
    const t = setTimeout(() => {
      dispatch(setSearchQuery(localQuery));
      dispatch(fetchChats(localQuery || undefined));
    }, 300);
    return () => clearTimeout(t);
  }, [localQuery, dispatch]);

  const sortedChats = useMemo(
    () => [...chats].sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt)),
    [chats]
  );

  return (
    <aside className="flex h-full w-full flex-col border-r border-[var(--border)] bg-[var(--bg-sidebar)] md:w-[380px]">
      <header className="flex items-center justify-between bg-[var(--bg-header)] px-4 py-3">
        <button
          type="button"
          onClick={() => dispatch(setShowProfile(true))}
          className="flex items-center gap-3"
        >
          <Avatar src={user?.avatarUrl} name={user?.fullName || 'You'} />
          <div className="text-left">
            <div className="font-semibold">{user?.fullName}</div>
            <div className="text-xs text-[var(--text-secondary)]">
              {connectionStatus === 'connected' ? 'Online' : 'Reconnecting…'}
            </div>
          </div>
        </button>
        <div className="flex items-center gap-1 text-[var(--text-secondary)]">
          <IconBtn onClick={() => dispatch(setShowNewChat(true))} title="New chat">
            <MessageSquarePlus className="h-5 w-5" />
          </IconBtn>
          <IconBtn onClick={() => dispatch(setShowNewGroup(true))} title="New group">
            <Users className="h-5 w-5" />
          </IconBtn>
          <IconBtn onClick={() => dispatch(toggleTheme())} title="Theme">
            {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </IconBtn>
          <IconBtn onClick={() => dispatch(toggleSound())} title="Sound">
            {soundEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
          </IconBtn>
          <IconBtn onClick={() => dispatch(setShowProfile(true))} title="Profile">
            <UserRound className="h-5 w-5" />
          </IconBtn>
          <IconBtn onClick={() => dispatch(logout())} title="Logout">
            <LogOut className="h-5 w-5" />
          </IconBtn>
        </div>
      </header>

      <div className="border-b border-[var(--border)] px-3 py-2">
        <div className="flex items-center gap-2 rounded-lg bg-[var(--bg-input)] px-3 py-2">
          <Search className="h-4 w-4 text-[var(--text-secondary)]" />
          <input
            value={localQuery}
            onChange={(e) => setLocalQuery(e.target.value)}
            placeholder="Search or start a new chat"
            className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--text-secondary)]"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {loadingChats && chats.length === 0 ? (
          <ChatListSkeleton />
        ) : sortedChats.length === 0 ? (
          <div className="p-6 text-center text-sm text-[var(--text-secondary)]">
            No chats yet. Start a conversation.
          </div>
        ) : (
          sortedChats.map((chat) => {
            const title = getChatTitle(chat, user?.id);
            const avatar = getChatAvatar(chat, user?.id);
            const isTyping = (typing[chat.id] ?? []).length > 0;
            const preview = isTyping
              ? 'typing…'
              : chat.lastMessage?.deletedForAll
                ? 'This message was deleted'
                : chat.lastMessage?.content ||
                  (chat.lastMessage ? chat.lastMessage.type.toLowerCase() : 'No messages yet');

            return (
              <button
                key={chat.id}
                type="button"
                onClick={() => dispatch(setActiveChat(chat.id))}
                className={`flex w-full items-center gap-3 border-b border-[var(--border)] px-3 py-3 text-left transition hover:bg-[var(--bg-header)] ${
                  activeChatId === chat.id ? 'bg-[var(--bg-header)]' : ''
                }`}
              >
                <Avatar src={avatar} name={title} online={undefined} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{title}</span>
                    <span className="shrink-0 text-xs text-[var(--text-secondary)]">
                      {chat.lastMessage
                        ? formatMessageTime(chat.lastMessage.createdAt)
                        : formatMessageTime(chat.updatedAt)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <span
                      className={`truncate text-sm ${
                        isTyping ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {preview}
                    </span>
                    {(chat.unreadCount ?? 0) > 0 && (
                      <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-xs font-semibold text-white">
                        {chat.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}

function IconBtn({
  children,
  onClick,
  title,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className="rounded-full p-2 transition hover:bg-[var(--border)]"
    >
      {children}
    </button>
  );
}
