import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCheck,
  MoreVertical,
  Reply,
  Smile,
  Trash2,
  Pencil,
  Forward,
} from 'lucide-react';
import EmojiPicker, { type EmojiClickData } from 'emoji-picker-react';
import InfiniteScroll from 'react-infinite-scroll-component';
import { Avatar } from '@/components/ui/Avatar';
import { MessageSkeleton } from '@/components/ui/Skeleton';
import { useAppDispatch, useAppSelector } from '@/hooks/useAppDispatch';
import {
  fetchMessages,
  removeMessageLocal,
  setActiveChat,
  updateMessage,
} from '@/features/chat/chatSlice';
import { setReplyToId } from '@/features/ui/uiSlice';
import { messageApi } from '@/services/chat.api';
import { formatMessageTime, getChatAvatar, getChatTitle, getOtherUser } from '@/utils/chat';
import { formatBytes } from '@/utils/notifications';
import type { Message } from '@/types';
import { MessageComposer } from './MessageComposer';
import { ArrowLeft } from 'lucide-react';

export function ChatWindow() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const {
    activeChatId,
    chats,
    messages,
    loadingMessages,
    hasMoreMessages,
    messagePage,
    typing,
    onlineUsers,
  } = useAppSelector((s) => s.chat);

  const chat = chats.find((c) => c.id === activeChatId);
  const list = activeChatId ? messages[activeChatId] ?? [] : [];
  const [menuMessageId, setMenuMessageId] = useState<string | null>(null);
  const [emojiFor, setEmojiFor] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeChatId) {
      dispatch(fetchMessages({ chatId: activeChatId, page: 1 }));
    }
  }, [activeChatId, dispatch]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [list.length, activeChatId]);

  const title = chat ? getChatTitle(chat, user?.id) : '';
  const avatar = chat ? getChatAvatar(chat, user?.id) : null;
  const other = chat ? getOtherUser(chat, user?.id) : undefined;
  const typingUsers = activeChatId ? typing[activeChatId] ?? [] : [];

  const subtitle = useMemo(() => {
    if (!chat) return '';
    if (typingUsers.length) return 'typing…';
    if (chat.type === 'GROUP') return `${chat.members.length} members`;
    if (other) {
      const online = onlineUsers.includes(other.id) || other.isOnline;
      if (online) return 'online';
      if (other.lastSeen) return `last seen ${formatMessageTime(other.lastSeen)}`;
    }
    return 'offline';
  }, [chat, typingUsers, other, onlineUsers]);

  if (!activeChatId || !chat) {
    return (
      <div className="hidden flex-1 flex-col items-center justify-center chat-wallpaper md:flex">
        <div className="max-w-md rounded-2xl bg-[var(--bg-sidebar)]/80 p-8 text-center shadow-[var(--shadow)] backdrop-blur">
          <h2 className="text-2xl font-semibold text-[var(--accent)]">ChatApp</h2>
          <p className="mt-2 text-[var(--text-secondary)]">
            Select a conversation or start a new chat to begin messaging.
          </p>
        </div>
      </div>
    );
  }

  const loadMore = () => {
    if (!activeChatId) return;
    const next = (messagePage[activeChatId] ?? 1) + 1;
    dispatch(fetchMessages({ chatId: activeChatId, page: next }));
  };

  const onReact = async (messageId: string, emoji: string) => {
    const { data } = await messageApi.react(messageId, emoji);
    dispatch(updateMessage(data.data));
    setEmojiFor(null);
  };

  const onDeleteForMe = async (message: Message) => {
    await messageApi.deleteForMe(message.id);
    dispatch(removeMessageLocal({ chatId: message.chatId, messageId: message.id }));
    setMenuMessageId(null);
  };

  const onDeleteForEveryone = async (message: Message) => {
    const { data } = await messageApi.deleteForEveryone(message.id);
    dispatch(updateMessage(data.data));
    setMenuMessageId(null);
  };

  const onSaveEdit = async (messageId: string) => {
    const { data } = await messageApi.edit(messageId, editText);
    dispatch(updateMessage(data.data));
    setEditingId(null);
    setEditText('');
  };

  return (
    <section className="flex h-full flex-1 flex-col bg-[var(--bg-chat)]">
      <header className="flex items-center gap-3 border-b border-[var(--border)] bg-[var(--bg-header)] px-3 py-2.5">
        <button
          type="button"
          className="rounded-full p-2 md:hidden"
          onClick={() => dispatch(setActiveChat(null))}
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <Avatar src={avatar} name={title} online={other ? onlineUsers.includes(other.id) : undefined} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{title}</div>
          <div className="truncate text-xs text-[var(--text-secondary)]">{subtitle}</div>
        </div>
      </header>

      <div
        id="messageScroll"
        className="chat-wallpaper flex-1 overflow-y-auto px-3 py-4"
        style={{ display: 'flex', flexDirection: 'column-reverse' }}
      >
        {loadingMessages && list.length === 0 ? (
          <MessageSkeleton />
        ) : (
          <InfiniteScroll
            dataLength={list.length}
            next={loadMore}
            hasMore={Boolean(hasMoreMessages[activeChatId])}
            loader={<div className="py-2 text-center text-xs text-[var(--text-secondary)]">Loading…</div>}
            inverse
            scrollableTarget="messageScroll"
            style={{ display: 'flex', flexDirection: 'column-reverse' }}
          >
            <div className="flex flex-col gap-1">
              {list.map((message) => {
                const mine = message.senderId === user?.id;
                const status = message.statuses?.find((s) => s.userId !== user?.id)?.status;
                const allSeen = message.statuses
                  ?.filter((s) => s.userId !== user?.id)
                  .every((s) => s.status === 'SEEN');

                return (
                  <div
                    key={message.id}
                    className={`group relative flex ${mine ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-lg px-3 py-2 shadow-sm md:max-w-[65%] ${
                        mine ? 'bg-[var(--bg-bubble-out)]' : 'bg-[var(--bg-bubble-in)]'
                      }`}
                    >
                      {!mine && chat.type === 'GROUP' && (
                        <div className="mb-1 text-xs font-semibold text-[var(--accent)]">
                          {message.sender.fullName}
                        </div>
                      )}

                      {message.replyTo && (
                        <div className="mb-1 rounded border-l-4 border-[var(--accent)] bg-black/5 px-2 py-1 text-xs dark:bg-white/5">
                          <div className="font-medium">{message.replyTo.sender.fullName}</div>
                          <div className="truncate text-[var(--text-secondary)]">
                            {message.replyTo.content || message.replyTo.type}
                          </div>
                        </div>
                      )}

                      {message.deletedForAll ? (
                        <em className="text-sm text-[var(--text-secondary)]">This message was deleted</em>
                      ) : editingId === message.id ? (
                        <div className="flex gap-2">
                          <input
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            className="flex-1 rounded border border-[var(--border)] bg-transparent px-2 py-1 text-sm outline-none"
                          />
                          <button
                            type="button"
                            className="text-sm text-[var(--accent)]"
                            onClick={() => onSaveEdit(message.id)}
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <MessageBody message={message} />
                      )}

                      {message.reactions?.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {Object.entries(
                            message.reactions.reduce<Record<string, number>>((acc, r) => {
                              acc[r.emoji] = (acc[r.emoji] ?? 0) + 1;
                              return acc;
                            }, {})
                          ).map(([emoji, count]) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => onReact(message.id, emoji)}
                              className="rounded-full bg-black/5 px-1.5 text-xs dark:bg-white/10"
                            >
                              {emoji} {count}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-[var(--text-secondary)]">
                        {message.isEdited && <span>edited</span>}
                        <span>{formatMessageTime(message.createdAt)}</span>
                        {mine && (
                          allSeen || status === 'SEEN' ? (
                            <CheckCheck className="h-3.5 w-3.5 text-sky-500" />
                          ) : status === 'DELIVERED' ? (
                            <CheckCheck className="h-3.5 w-3.5" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )
                        )}
                      </div>
                    </div>

                    <div className={`absolute top-0 ${mine ? 'left-0' : 'right-0'} hidden group-hover:flex`}>
                      <button
                        type="button"
                        className="rounded-full bg-[var(--bg-header)] p-1 shadow"
                        onClick={() =>
                          setMenuMessageId(menuMessageId === message.id ? null : message.id)
                        }
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                    </div>

                    {menuMessageId === message.id && (
                      <div
                        className={`absolute z-10 mt-8 w-44 overflow-hidden rounded-lg bg-[var(--bg-sidebar)] shadow-lg ${
                          mine ? 'right-2' : 'left-2'
                        }`}
                      >
                        <MenuItem
                          icon={<Reply className="h-4 w-4" />}
                          label="Reply"
                          onClick={() => {
                            dispatch(setReplyToId(message.id));
                            setMenuMessageId(null);
                          }}
                        />
                        <MenuItem
                          icon={<Smile className="h-4 w-4" />}
                          label="React"
                          onClick={() => {
                            setEmojiFor(message.id);
                            setMenuMessageId(null);
                          }}
                        />
                        {mine && message.type === 'TEXT' && (
                          <MenuItem
                            icon={<Pencil className="h-4 w-4" />}
                            label="Edit"
                            onClick={() => {
                              setEditingId(message.id);
                              setEditText(message.content || '');
                              setMenuMessageId(null);
                            }}
                          />
                        )}
                        <MenuItem
                          icon={<Forward className="h-4 w-4" />}
                          label="Forward"
                          onClick={async () => {
                            const targets = chats
                              .filter((c) => c.id !== message.chatId)
                              .slice(0, 1)
                              .map((c) => c.id);
                            if (targets.length) await messageApi.forward(message.id, targets);
                            setMenuMessageId(null);
                          }}
                        />
                        <MenuItem
                          icon={<Trash2 className="h-4 w-4" />}
                          label="Delete for me"
                          onClick={() => onDeleteForMe(message)}
                        />
                        {mine && (
                          <MenuItem
                            icon={<Trash2 className="h-4 w-4" />}
                            label="Delete for everyone"
                            onClick={() => onDeleteForEveryone(message)}
                          />
                        )}
                      </div>
                    )}

                    {emojiFor === message.id && (
                      <div className={`absolute z-20 ${mine ? 'right-0' : 'left-0'} top-10`}>
                        <EmojiPicker
                          onEmojiClick={(emojiData: EmojiClickData) =>
                            onReact(message.id, emojiData.emoji)
                          }
                          height={350}
                          width={300}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>
          </InfiniteScroll>
        )}
      </div>

      <MessageComposer chatId={activeChatId} />
    </section>
  );
}

function MessageBody({ message }: { message: Message }) {
  if (message.type === 'IMAGE' && message.mediaUrl) {
    return (
      <a href={message.mediaUrl} target="_blank" rel="noreferrer">
        <img src={message.mediaUrl} alt="attachment" className="max-h-64 rounded-md object-cover" />
      </a>
    );
  }
  if ((message.type === 'VIDEO' || message.type === 'VOICE' || message.type === 'AUDIO') && message.mediaUrl) {
    return message.type === 'VIDEO' ? (
      <video src={message.mediaUrl} controls className="max-h-64 rounded-md" />
    ) : (
      <audio src={message.mediaUrl} controls className="w-56" />
    );
  }
  if (message.type === 'PDF' && message.mediaUrl) {
    return (
      <a
        href={message.mediaUrl}
        target="_blank"
        rel="noreferrer"
        className="block text-sm text-[var(--accent)] underline"
      >
        PDF document {formatBytes(message.mediaSize)}
      </a>
    );
  }
  return <p className="whitespace-pre-wrap break-words text-sm">{message.content}</p>;
}

function MenuItem({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-[var(--bg-header)]"
    >
      {icon}
      {label}
    </button>
  );
}
