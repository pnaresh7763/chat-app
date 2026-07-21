import Redis from 'ioredis';
import { env } from './env';
import { logger } from '../utils/logger';

let redis: Redis | null = null;
let redisSub: Redis | null = null;
let redisAvailable = false;

const redisOptions = {
  maxRetriesPerRequest: 1,
  enableReadyCheck: true,
  lazyConnect: true,
  retryStrategy: () => null, // do not keep reconnecting when Redis is down
  reconnectOnError: () => false,
};

export function isRedisAvailable(): boolean {
  return redisAvailable;
}

export function getRedis(): Redis {
  if (!redis) {
    redis = new Redis(env.REDIS_URL, redisOptions);
    redis.on('error', (err) => {
      if (redisAvailable) logger.error('Redis error', err);
    });
    redis.on('connect', () => {
      redisAvailable = true;
      logger.info('Redis connected');
    });
  }
  return redis;
}

export function getRedisSub(): Redis {
  if (!redisSub) {
    redisSub = new Redis(env.REDIS_URL, {
      ...redisOptions,
      maxRetriesPerRequest: null,
    });
    redisSub.on('error', () => undefined);
  }
  return redisSub;
}

export async function connectRedis(): Promise<void> {
  try {
    await getRedis().connect();
    await getRedisSub().connect();
    redisAvailable = true;
  } catch (error) {
    redisAvailable = false;
    try {
      getRedis().disconnect();
      getRedisSub().disconnect();
    } catch {
      /* ignore */
    }
    redis = null;
    redisSub = null;
    logger.warn('Redis unavailable — presence will use in-memory fallback');
  }
}
