import { ChatType, Prisma } from '@prisma/client';
import { prisma } from '../config/database';
import { AppError } from '../utils/AppError';
import { activeMemberFilter, getPagination } from '../utils/helpers';
import { uploadService } from './upload.service';

const memberSelect = {
  id: true,
  isAdmin: true,
  joinedAt: true,
  lastReadAt: true,
  user: {
    select: {
      id: true,
      username: true,
      fullName: true,
      avatarUrl: true,
      isOnline: true,
      lastSeen: true,
    },
  },
} satisfies Prisma.ChatMemberSelect;

const activeMembersInclude = {
  where: activeMemberFilter,
  include: { user: memberSelect.user },
};

export class ChatService {
  async createPrivateChat(currentUserId: string, otherUserId: string) {
    if (currentUserId === otherUserId) {
      throw new AppError('Cannot create chat with yourself', 400);
    }

    const other = await prisma.user.findUnique({ where: { id: otherUserId } });
    if (!other) throw new AppError('User not found', 404);

    const blocked = await prisma.blockedUser.findFirst({
      where: {
        OR: [
          { blockerId: currentUserId, blockedId: otherUserId },
          { blockerId: otherUserId, blockedId: currentUserId },
        ],
      },
    });
    if (blocked) throw new AppError('Cannot chat with this user', 403);

    // Find any private chat between these two users (ignore leftAt filter quirks)
    const candidates = await prisma.chat.findMany({
      where: {
        type: ChatType.PRIVATE,
        AND: [
          { members: { some: { userId: currentUserId } } },
          { members: { some: { userId: otherUserId } } },
        ],
      },
      include: {
        members: { include: { user: memberSelect.user } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    const existing = candidates.find((chat) => {
      const active = chat.members.filter((m) => !m.leftAt);
      return (
        active.length === 2 &&
        active.some((m) => m.userId === currentUserId) &&
        active.some((m) => m.userId === otherUserId)
      );
    });

    if (existing) {
      // Soft-remove any older duplicate private chats between the same pair
      const duplicates = candidates.filter((c) => c.id !== existing.id);
      await Promise.all(
        duplicates.map(async (dupe) => {
          await prisma.message.deleteMany({ where: { chatId: dupe.id } });
          await prisma.chatMember.deleteMany({ where: { chatId: dupe.id } });
          await prisma.chat.delete({ where: { id: dupe.id } });
        })
      );
      return existing;
    }

    return prisma.chat.create({
      data: {
        type: ChatType.PRIVATE,
        createdById: currentUserId,
        members: {
          create: [{ userId: currentUserId }, { userId: otherUserId }],
        },
      },
      include: {
        members: { include: { user: memberSelect.user } },
      },
    });
  }

  async createGroup(
    currentUserId: string,
    input: { name: string; description?: string; memberIds: string[] }
  ) {
    const uniqueMembers = [...new Set([currentUserId, ...input.memberIds])];

    return prisma.chat.create({
      data: {
        type: ChatType.GROUP,
        name: input.name,
        description: input.description,
        createdById: currentUserId,
        members: {
          create: uniqueMembers.map((userId) => ({
            userId,
            isAdmin: userId === currentUserId,
          })),
        },
      },
      include: {
        members: { include: { user: memberSelect.user } },
      },
    });
  }

  async getUserChats(userId: string, page = 1, limit = 30, q?: string) {
    const { skip, limit: take } = getPagination(page, limit);

    const memberships = await prisma.chatMember.findMany({
      where: {
        userId,
        ...activeMemberFilter,
        ...(q
          ? {
              chat: {
                OR: [
                  { name: { contains: q, mode: 'insensitive' } },
                  {
                    members: {
                      some: {
                        user: {
                          OR: [
                            { username: { contains: q, mode: 'insensitive' } },
                            { fullName: { contains: q, mode: 'insensitive' } },
                          ],
                        },
                      },
                    },
                  },
                ],
              },
            }
          : {}),
      },
      include: {
        chat: {
          include: {
            members: activeMembersInclude,
            messages: {
              where: { deletedForAll: false },
              orderBy: { createdAt: 'desc' },
              take: 1,
              include: {
                sender: {
                  select: { id: true, username: true, fullName: true },
                },
              },
            },
          },
        },
      },
      orderBy: { chat: { updatedAt: 'desc' } },
      skip,
      take,
    });

    const chatIds = memberships.map((m) => m.chatId);
    const unreadCounts = await Promise.all(
      chatIds.map(async (chatId) => {
        const member = memberships.find((m) => m.chatId === chatId)!;
        const count = await prisma.message.count({
          where: {
            chatId,
            senderId: { not: userId },
            deletedForAll: false,
            NOT: { deletedForUserIds: { has: userId } },
            ...(member.lastReadAt ? { createdAt: { gt: member.lastReadAt } } : {}),
          },
        });
        return { chatId, count };
      })
    );

    const unreadMap = Object.fromEntries(unreadCounts.map((u) => [u.chatId, u.count]));

    const chats = memberships.map((m) => ({
      ...m.chat,
      unreadCount: unreadMap[m.chatId] ?? 0,
      lastMessage: m.chat.messages[0] ?? null,
      messages: undefined,
    }));

    const total = await prisma.chatMember.count({
      where: { userId, ...activeMemberFilter },
    });

    return {
      chats,
      meta: { page, limit: take, total, totalPages: Math.ceil(total / take) },
    };
  }

  async getChatById(chatId: string, userId: string) {
    await this.assertMembership(chatId, userId);

    return prisma.chat.findUniqueOrThrow({
      where: { id: chatId },
      include: {
        members: activeMembersInclude,
      },
    });
  }

  async updateGroup(
    chatId: string,
    userId: string,
    data: { name?: string; description?: string | null }
  ) {
    await this.assertAdmin(chatId, userId);

    return prisma.chat.update({
      where: { id: chatId },
      data,
      include: {
        members: activeMembersInclude,
      },
    });
  }

  async updateGroupIcon(chatId: string, userId: string, file: Express.Multer.File) {
    await this.assertAdmin(chatId, userId);
    const uploaded = await uploadService.uploadFile(file, 'groups');
    return prisma.chat.update({
      where: { id: chatId },
      data: { avatarUrl: uploaded.url },
      include: {
        members: activeMembersInclude,
      },
    });
  }

  async addMembers(chatId: string, adminId: string, memberIds: string[]) {
    await this.assertAdmin(chatId, adminId);

    const chat = await prisma.chat.findUnique({ where: { id: chatId } });
    if (!chat || chat.type !== ChatType.GROUP) {
      throw new AppError('Group chat not found', 404);
    }

    await Promise.all(
      memberIds.map((userId) =>
        prisma.chatMember.upsert({
          where: { chatId_userId: { chatId, userId } },
          create: { chatId, userId },
          update: { leftAt: null },
        })
      )
    );

    return this.getChatById(chatId, adminId);
  }

  async removeMember(chatId: string, adminId: string, memberId: string) {
    await this.assertAdmin(chatId, adminId);
    if (adminId === memberId) throw new AppError('Use leave group instead', 400);

    await prisma.chatMember.update({
      where: { chatId_userId: { chatId, userId: memberId } },
      data: { leftAt: new Date(), isAdmin: false },
    });

    return this.getChatById(chatId, adminId);
  }

  async leaveGroup(chatId: string, userId: string) {
    const membership = await this.assertMembership(chatId, userId);
    const chat = await prisma.chat.findUniqueOrThrow({ where: { id: chatId } });
    if (chat.type !== ChatType.GROUP) throw new AppError('Not a group chat', 400);

    await prisma.chatMember.update({
      where: { id: membership.id },
      data: { leftAt: new Date(), isAdmin: false },
    });

    if (membership.isAdmin) {
      const nextAdmin = await prisma.chatMember.findFirst({
        where: { chatId, userId: { not: userId }, ...activeMemberFilter },
        orderBy: { joinedAt: 'asc' },
      });
      if (nextAdmin) {
        await prisma.chatMember.update({
          where: { id: nextAdmin.id },
          data: { isAdmin: true },
        });
      }
    }

    return { message: 'Left group successfully' };
  }

  async markAsRead(chatId: string, userId: string) {
    await this.assertMembership(chatId, userId);
    await prisma.chatMember.update({
      where: { chatId_userId: { chatId, userId } },
      data: { lastReadAt: new Date() },
    });
  }

  async assertMembership(chatId: string, userId: string) {
    const membership = await prisma.chatMember.findFirst({
      where: { chatId, userId, ...activeMemberFilter },
    });
    if (!membership) throw new AppError('Not a member of this chat', 403);
    return membership;
  }

  async assertAdmin(chatId: string, userId: string) {
    const membership = await this.assertMembership(chatId, userId);
    if (!membership.isAdmin) throw new AppError('Admin privileges required', 403);
    return membership;
  }

  async getMemberIds(chatId: string): Promise<string[]> {
    const members = await prisma.chatMember.findMany({
      where: { chatId, ...activeMemberFilter },
      select: { userId: true },
    });
    return members.map((m) => m.userId);
  }
}

export const chatService = new ChatService();
