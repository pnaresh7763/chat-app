import { z } from 'zod';

/** MongoDB ObjectId (24 hex chars) */
export const objectId = z
  .string()
  .regex(/^[a-f\d]{24}$/i, 'Invalid id');

export const registerSchema = z.object({
  email: z.string().email().max(255),
  username: z
    .string()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores'),
  password: z.string().min(8).max(128),
  fullName: z.string().min(1).max(100),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(8).max(128),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

export const updateProfileSchema = z.object({
  fullName: z.string().min(1).max(100).optional(),
  bio: z.string().max(500).optional().nullable(),
  username: z
    .string()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_]+$/)
    .optional(),
});

export const createPrivateChatSchema = z.object({
  userId: objectId,
});

export const createGroupSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  memberIds: z.array(objectId).min(1).max(500),
});

export const updateGroupSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional().nullable(),
});

export const groupMembersSchema = z.object({
  memberIds: z.array(objectId).min(1).max(100),
});

export const sendMessageSchema = z.object({
  chatId: objectId,
  content: z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : v),
    z.string().max(5000).optional()
  ),
  type: z.preprocess(
    (v) => (v === '' || v === undefined ? 'TEXT' : v),
    z.enum(['TEXT', 'IMAGE', 'VIDEO', 'AUDIO', 'PDF', 'VOICE'])
  ),
  replyToId: z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : v),
    objectId.optional()
  ),
  mediaUrl: z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : v),
    z.string().url().optional()
  ),
  mediaPublicId: z.string().optional(),
  mediaMimeType: z.string().optional(),
  mediaSize: z.coerce.number().int().positive().optional(),
});

export const editMessageSchema = z.object({
  content: z.string().min(1).max(5000),
});

export const reactMessageSchema = z.object({
  emoji: z.string().min(1).max(16),
});

export const forwardMessageSchema = z.object({
  chatIds: z.array(objectId).min(1).max(20),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(30),
  q: z.string().optional(),
});
