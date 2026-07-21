import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/hooks/useAppDispatch';
import { fetchMe } from '@/features/auth/authSlice';
import { useSocket } from '@/hooks/useSocket';
import { useThemeInit } from '@/hooks/useThemeInit';
import { Sidebar } from '@/features/chat/Sidebar';
import { ChatWindow } from '@/features/chat/ChatWindow';
import { NewChatModal, NewGroupModal, ProfileModal } from '@/features/chat/Modals';

export default function ChatPage() {
  const dispatch = useAppDispatch();
  const activeChatId = useAppSelector((s) => s.chat.activeChatId);
  const initialized = useAppSelector((s) => s.auth.initialized);

  useThemeInit();
  useSocket();

  useEffect(() => {
    if (!initialized) dispatch(fetchMe());
  }, [dispatch, initialized]);

  return (
    <div className="flex h-full overflow-hidden">
      <div className={`${activeChatId ? 'hidden md:flex' : 'flex'} h-full w-full md:w-auto`}>
        <Sidebar />
      </div>
      <div className={`${activeChatId ? 'flex' : 'hidden md:flex'} h-full min-w-0 flex-1`}>
        <ChatWindow />
      </div>
      <NewChatModal />
      <NewGroupModal />
      <ProfileModal />
    </div>
  );
}
