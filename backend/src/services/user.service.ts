import { prisma } from '../config/database';
import { AppError } from '../utils/AppError';
import { comparePassword, hashPassword } from '../utils/password';
import { getPagination, sanitizeUser } from '../utils/helpers';
import { uploadService } from './upload.service';

export class UserService {
  async getProfile(userId: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError('User not found', 404);
    return sanitizeUser(user);
  }

  async updateProfile(
    userId: string,
    data: { fullName?: string; bio?: string | null; username?: string }
  ) {
    if (data.username) {
      const taken = await prisma.user.findFirst({
        where: {
          username: data.username.toLowerCase(),
          NOT: { id: userId },
        },
      });
      if (taken) throw new AppError('Username already taken', 409);
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
        ...(data.bio !== undefined ? { bio: data.bio } : {}),
        ...(data.username !== undefined ? { username: data.username.toLowerCase() } : {}),
      },
    });

    return sanitizeUser(user);
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError('User not found', 404);

    if (!(await comparePassword(currentPassword, user.password))) {
      throw new AppError('Current password is incorrect', 400);
    }

    const password = await hashPassword(newPassword);
    await prisma.user.update({ where: { id: userId }, data: { password } });
    await prisma.refreshToken.deleteMany({ where: { userId } });

    return { message: 'Password changed successfully' };
  }

  async uploadAvatar(userId: string, file: Express.Multer.File) {
    const uploaded = await uploadService.uploadFile(file, 'avatars');
    const user = await prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: uploaded.url },
    });
    return sanitizeUser(user);
  }

  async searchUsers(currentUserId: string, q: string, page = 1, limit = 20) {
    const { skip, limit: take } = getPagination(page, limit);
    const blocked = await prisma.blockedUser.findMany({
      where: {
        OR: [{ blockerId: currentUserId }, { blockedId: currentUserId }],
      },
      select: { blockerId: true, blockedId: true },
    });

    const excluded = new Set<string>([currentUserId]);
    blocked.forEach((b) => {
      excluded.add(b.blockerId);
      excluded.add(b.blockedId);
    });

    const where = {
      id: { notIn: [...excluded] },
      OR: [
        { username: { contains: q, mode: 'insensitive' as const } },
        { fullName: { contains: q, mode: 'insensitive' as const } },
        { email: { contains: q, mode: 'insensitive' as const } },
      ],
    };

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take,
        orderBy: { username: 'asc' },
        select: {
          id: true,
          username: true,
          fullName: true,
          avatarUrl: true,
          bio: true,
          isOnline: true,
          lastSeen: true,
        },
      }),
      prisma.user.count({ where }),
    ]);

    return {
      users,
      meta: { page, limit: take, total, totalPages: Math.ceil(total / take) },
    };
  }

  async blockUser(blockerId: string, blockedId: string) {
    if (blockerId === blockedId) throw new AppError('Cannot block yourself', 400);

    const target = await prisma.user.findUnique({ where: { id: blockedId } });
    if (!target) throw new AppError('User not found', 404);

    await prisma.blockedUser.upsert({
      where: { blockerId_blockedId: { blockerId, blockedId } },
      create: { blockerId, blockedId },
      update: {},
    });

    return { message: 'User blocked' };
  }

  async unblockUser(blockerId: string, blockedId: string) {
    await prisma.blockedUser.deleteMany({ where: { blockerId, blockedId } });
    return { message: 'User unblocked' };
  }

  async getBlockedUsers(userId: string) {
    const blocks = await prisma.blockedUser.findMany({
      where: { blockerId: userId },
      include: {
        blocked: {
          select: {
            id: true,
            username: true,
            fullName: true,
            avatarUrl: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return blocks.map((b) => b.blocked);
  }

  async setOnlineStatus(userId: string, isOnline: boolean) {
    return prisma.user.update({
      where: { id: userId },
      data: { isOnline, lastSeen: new Date() },
      select: { id: true, isOnline: true, lastSeen: true },
    });
  }
}

export const userService = new UserService();
