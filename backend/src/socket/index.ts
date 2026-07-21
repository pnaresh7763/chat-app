import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { env } from '../config/env';
import { verifyAccessToken } from '../utils/jwt';
import { logger } from '../utils/logger';
import { getRedis, getRedisSub } from '../config/redis';
import { presenceService } from '../services/presence.service';
import { userService } from '../services/user.service';
import { messageService } from '../services/message.service';
import { chatService } from '../services/chat.service';
import { MessageType } from '@prisma/client';

interface AuthedSocket extends Socket {
  userId?: string;
}

export function initSocket(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_URL,
      credentials: true,
    },
    pingInterval: 25000,
    pingTimeout: 20000,
    transports: ['websocket', 'polling'],
  });

  try {
    const pub = getRedis();
    const sub = getRedisSub();
    if (pub.status === 'ready' || pub.status === 'connecting') {
      io.adapter(createAdapter(pub, sub));
      logger.info('Socket.IO Redis adapter attached');
    }
  } catch {
    logger.warn('Socket.IO running without Redis adapter');
  }

  io.use((socket: AuthedSocket, next) => {
    try {
      const token =
        (socket.handshake.auth?.token as string | undefined) ||
        (socket.handshake.headers.authorization?.replace('Bearer ', '') as string | undefined);

      if (!token) return next(new Error('Authentication required'));

      const payload = verifyAccessToken(token);
      socket.userId = payload.userId;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', async (socket: AuthedSocket) => {
    const userId = socket.userId!;
    logger.info('Socket connected', { userId, socketId: socket.id });

    socket.join(`user:${userId}`);

    const onlineUsers = await presenceService.setOnline(userId, socket.id);
    await userService.setOnlineStatus(userId, true);
    io.emit('online_users', onlineUsers);

    socket.on('join_chat', async (chatId: string) => {
      try {
        await chatService.assertMembership(chatId, userId);
        socket.join(`chat:${chatId}`);
        socket.emit('joined_chat', { chatId });
      } catch (error) {
        socket.emit('error_event', { message: (error as Error).message });
      }
    });

    socket.on('leave_chat', (chatId: string) => {
      socket.leave(`chat:${chatId}`);
    });

    socket.on(
      'send_message',
      async (payload: {
        chatId: string;
        content?: string;
        type?: MessageType;
        replyToId?: string;
        mediaUrl?: string;
        mediaPublicId?: string;
        mediaMimeType?: string;
        mediaSize?: number;
      }) => {
        try {
          const message = await messageService.sendMessage(userId, payload);
          io.to(`chat:${payload.chatId}`).emit('receive_message', message);

          const memberIds = await chatService.getMemberIds(payload.chatId);
          memberIds
            .filter((id) => id !== userId)
            .forEach((memberId) => {
              io.to(`user:${memberId}`).emit('notification', {
                type: 'MESSAGE',
                chatId: payload.chatId,
                message,
              });
            });
        } catch (error) {
          socket.emit('error_event', { message: (error as Error).message });
        }
      }
    );

    socket.on('typing', async ({ chatId }: { chatId: string }) => {
      try {
        await chatService.assertMembership(chatId, userId);
        socket.to(`chat:${chatId}`).emit('typing', { chatId, userId });
      } catch {
        /* ignore */
      }
    });

    socket.on('stop_typing', async ({ chatId }: { chatId: string }) => {
      try {
        await chatService.assertMembership(chatId, userId);
        socket.to(`chat:${chatId}`).emit('stop_typing', { chatId, userId });
      } catch {
        /* ignore */
      }
    });

    socket.on('message_delivered', async ({ messageId, chatId }: { messageId: string; chatId: string }) => {
      try {
        const status = await messageService.markDelivered(messageId, userId);
        if (status) {
          io.to(`chat:${chatId}`).emit('message_delivered', { messageId, userId, status });
        }
      } catch {
        /* ignore */
      }
    });

    socket.on('message_seen', async ({ chatId }: { chatId: string }) => {
      try {
        const result = await messageService.markSeen(chatId, userId);
        io.to(`chat:${chatId}`).emit('message_seen', result);
      } catch (error) {
        socket.emit('error_event', { message: (error as Error).message });
      }
    });

    socket.on('disconnect', async () => {
      const result = await presenceService.setOffline(socket.id);
      if (result.userId && !result.stillOnline) {
        await userService.setOnlineStatus(result.userId, false);
      }
      io.emit('online_users', result.onlineUsers);
      logger.info('Socket disconnected', { userId, socketId: socket.id });
    });
  });

  return io;
}
