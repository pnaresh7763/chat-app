import { useEffect } from 'react';
import { socketService } from '@/services/socket';
import { useAppDispatch, useAppSelector } from '@/hooks/useAppDispatch';
import {
  receiveMessage,
  setConnectionStatus,
  setOnlineUsers,
  setTyping,
  clearUnread,
} from '@/features/chat/chatSlice';
import { playNotificationSound } from '@/utils/notifications';

export function useSocket() {
  const dispatch = useAppDispatch();
  const token = useAppSelector((s) => s.auth.accessToken);
  const userId = useAppSelector((s) => s.auth.user?.id);
  const activeChatId = useAppSelector((s) => s.chat.activeChatId);
  const soundEnabled = useAppSelector((s) => s.ui.soundEnabled);

  useEffect(() => {
    if (!token) {
      socketService.disconnect();
      dispatch(setConnectionStatus('disconnected'));
      return;
    }

    dispatch(setConnectionStatus('connecting'));
    const socket = socketService.connect(token);

    const onConnect = () => dispatch(setConnectionStatus('connected'));
    const onDisconnect = () => dispatch(setConnectionStatus('disconnected'));

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);

    socketService.onOnlineUsers((users) => dispatch(setOnlineUsers(users)));
    socketService.onReceiveMessage((message) => {
      dispatch(receiveMessage(message));
      if (message.senderId !== userId) {
        socketService.markDelivered(message.id, message.chatId);
        if (document.hidden || message.chatId !== activeChatId) {
          if (soundEnabled) playNotificationSound();
          if (Notification.permission === 'granted') {
            new Notification(message.sender.fullName, {
              body: message.content || `Sent a ${message.type.toLowerCase()}`,
              icon: message.sender.avatarUrl || undefined,
            });
          }
        }
        if (message.chatId === activeChatId) {
          socketService.markSeen(message.chatId);
          dispatch(clearUnread(message.chatId));
        }
      }
    });

    socketService.onTyping(({ chatId, userId: typingUserId }) => {
      if (typingUserId !== userId) {
        dispatch(setTyping({ chatId, userId: typingUserId, isTyping: true }));
      }
    });

    socketService.onStopTyping(({ chatId, userId: typingUserId }) => {
      dispatch(setTyping({ chatId, userId: typingUserId, isTyping: false }));
    });

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socketService.offAll();
      socketService.disconnect();
    };
  }, [token, userId, dispatch, soundEnabled]);

  useEffect(() => {
    if (activeChatId && token) {
      socketService.joinChat(activeChatId);
      socketService.markSeen(activeChatId);
      dispatch(clearUnread(activeChatId));
      return () => socketService.leaveChat(activeChatId);
    }
  }, [activeChatId, token, dispatch]);
}
