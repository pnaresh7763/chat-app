import { getRedis } from '../config/redis';
import { logger } from '../utils/logger';

const ONLINE_SET = 'presence:online';
const SOCKET_USER_PREFIX = 'presence:socket:';
const USER_SOCKETS_PREFIX = 'presence:user:sockets:';

const memoryOnline = new Set<string>();
const memorySocketUser = new Map<string, string>();
const memoryUserSockets = new Map<string, Set<string>>();

async function withRedis<T>(fn: () => Promise<T>, fallback: () => T | Promise<T>): Promise<T> {
  try {
    const redis = getRedis();
    if (redis.status !== 'ready') return fallback();
    return await fn();
  } catch (error) {
    logger.debug('Presence redis fallback', error);
    return fallback();
  }
}

export class PresenceService {
  async setOnline(userId: string, socketId: string): Promise<string[]> {
    return withRedis(
      async () => {
        const redis = getRedis();
        await redis.sadd(ONLINE_SET, userId);
        await redis.set(`${SOCKET_USER_PREFIX}${socketId}`, userId);
        await redis.sadd(`${USER_SOCKETS_PREFIX}${userId}`, socketId);
        return redis.smembers(ONLINE_SET);
      },
      () => {
        memoryOnline.add(userId);
        memorySocketUser.set(socketId, userId);
        if (!memoryUserSockets.has(userId)) memoryUserSockets.set(userId, new Set());
        memoryUserSockets.get(userId)!.add(socketId);
        return [...memoryOnline];
      }
    );
  }

  async setOffline(socketId: string): Promise<{ userId?: string; stillOnline: boolean; onlineUsers: string[] }> {
    return withRedis(
      async () => {
        const redis = getRedis();
        const userId = await redis.get(`${SOCKET_USER_PREFIX}${socketId}`);
        if (!userId) {
          return { stillOnline: false, onlineUsers: await redis.smembers(ONLINE_SET) };
        }

        await redis.del(`${SOCKET_USER_PREFIX}${socketId}`);
        await redis.srem(`${USER_SOCKETS_PREFIX}${userId}`, socketId);
        const remaining = await redis.scard(`${USER_SOCKETS_PREFIX}${userId}`);
        const stillOnline = remaining > 0;
        if (!stillOnline) {
          await redis.srem(ONLINE_SET, userId);
          await redis.del(`${USER_SOCKETS_PREFIX}${userId}`);
        }

        return {
          userId,
          stillOnline,
          onlineUsers: await redis.smembers(ONLINE_SET),
        };
      },
      () => {
        const userId = memorySocketUser.get(socketId);
        memorySocketUser.delete(socketId);
        if (!userId) return { stillOnline: false, onlineUsers: [...memoryOnline] };

        const sockets = memoryUserSockets.get(userId);
        sockets?.delete(socketId);
        const stillOnline = Boolean(sockets && sockets.size > 0);
        if (!stillOnline) {
          memoryOnline.delete(userId);
          memoryUserSockets.delete(userId);
        }
        return { userId, stillOnline, onlineUsers: [...memoryOnline] };
      }
    );
  }

  async getOnlineUsers(): Promise<string[]> {
    return withRedis(
      () => getRedis().smembers(ONLINE_SET),
      () => [...memoryOnline]
    );
  }
}

export const presenceService = new PresenceService();
