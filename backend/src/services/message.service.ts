import { MessageStatusType, MessageType, Prisma } from '@prisma/client';
import { prisma } from '../config/database';
import { AppError } from '../utils/AppError';
import { escapeHtml, getPagination } from '../utils/helpers';
import { chatService } from './chat.service';

const messageInclude = {
  sender: {
    select: { id: true, username: true, fullName: true, avatarUrl: true },
  },
  replyTo: {
    select: {
      id: true,
      content: true,
      type: true,
      mediaUrl: true,
      sender: { select: { id: true, username: true, fullName: true } },
    },
  },
  reactions: {
    include: {
      user: { select: { id: true, username: true, fullName: true } },
    },
  },
  statuses: true,
} satisfies Prisma.MessageInclude;

export class MessageService {
  async sendMessage(
    senderId: string,
    input: {
      chatId: string;
      content?: string;
      type?: MessageType;
      replyToId?: string;
      mediaUrl?: string;
      mediaPublicId?: string;
      mediaMimeType?: string;
      mediaSize?: number;
    }
  ) {
    await chatService.assertMembership(input.chatId, senderId);

    const type = input.type ?? MessageType.TEXT;
    if (type === MessageType.TEXT && !input.content?.trim()) {
      throw new AppError('Message content is required', 400);
    }

    if (input.replyToId) {
      const reply = await prisma.message.findFirst({
        where: { id: input.replyToId, chatId: input.chatId },
      });
      if (!reply) throw new AppError('Reply target not found', 404);
    }

    const memberIds = await chatService.getMemberIds(input.chatId);
    const recipients = memberIds.filter((id) => id !== senderId);

    const message = await prisma.message.create({
      data: {
        chatId: input.chatId,
        senderId,
        type,
        content: input.content ? escapeHtml(input.content.trim()) : null,
        replyToId: input.replyToId,
        mediaUrl: input.mediaUrl,
        mediaPublicId: input.mediaPublicId,
        mediaMimeType: input.mediaMimeType,
        mediaSize: input.mediaSize,
        statuses: {
          create: [
            { userId: senderId, status: MessageStatusType.SEEN },
            ...recipients.map((userId) => ({
              userId,
              status: MessageStatusType.SENT,
            })),
          ],
        },
      },
      include: messageInclude,
    });

    await prisma.chat.update({
      where: { id: input.chatId },
      data: { updatedAt: new Date() },
    });

    await prisma.chatMember.update({
      where: { chatId_userId: { chatId: input.chatId, userId: senderId } },
      data: { lastReadAt: new Date() },
    });

    if (recipients.length) {
      await prisma.notification.createMany({
        data: recipients.map((userId) => ({
          userId,
          type: 'MESSAGE' as const,
          title: 'New message',
          body: input.content?.slice(0, 120) ?? `Sent a ${type.toLowerCase()}`,
          data: { chatId: input.chatId, messageId: message.id },
        })),
      });
    }

    return message;
  }

  async getMessages(chatId: string, userId: string, page = 1, limit = 40, q?: string) {
    await chatService.assertMembership(chatId, userId);
    const { skip, limit: take } = getPagination(page, limit);

    const where: Prisma.MessageWhereInput = {
      chatId,
      deletedForAll: false,
      NOT: { deletedForUserIds: { has: userId } },
      ...(q
        ? {
            content: { contains: q, mode: 'insensitive' },
          }
        : {}),
    };

    const [messages, total] = await Promise.all([
      prisma.message.findMany({
        where,
        include: messageInclude,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      prisma.message.count({ where }),
    ]);

    return {
      messages: messages.reverse(),
      meta: { page, limit: take, total, totalPages: Math.ceil(total / take) },
    };
  }

  async editMessage(messageId: string, userId: string, content: string) {
    const message = await prisma.message.findUnique({ where: { id: messageId } });
    if (!message || message.deletedForAll) throw new AppError('Message not found', 404);
    if (message.senderId !== userId) throw new AppError('Cannot edit this message', 403);
    if (message.type !== MessageType.TEXT) throw new AppError('Only text messages can be edited', 400);

    return prisma.message.update({
      where: { id: messageId },
      data: {
        content: escapeHtml(content.trim()),
        isEdited: true,
        editedAt: new Date(),
      },
      include: messageInclude,
    });
  }

  async deleteForMe(messageId: string, userId: string) {
    const message = await prisma.message.findUnique({ where: { id: messageId } });
    if (!message) throw new AppError('Message not found', 404);
    await chatService.assertMembership(message.chatId, userId);

    const deletedForUserIds = [...new Set([...message.deletedForUserIds, userId])];
    await prisma.message.update({
      where: { id: messageId },
      data: { deletedForUserIds },
    });

    return { message: 'Message deleted for you' };
  }

  async deleteForEveryone(messageId: string, userId: string) {
    const message = await prisma.message.findUnique({ where: { id: messageId } });
    if (!message) throw new AppError('Message not found', 404);
    if (message.senderId !== userId) throw new AppError('Cannot delete this message', 403);

    return prisma.message.update({
      where: { id: messageId },
      data: {
        deletedForAll: true,
        deletedAt: new Date(),
        content: null,
        mediaUrl: null,
      },
      include: messageInclude,
    });
  }

  async react(messageId: string, userId: string, emoji: string) {
    const message = await prisma.message.findUnique({ where: { id: messageId } });
    if (!message || message.deletedForAll) throw new AppError('Message not found', 404);
    await chatService.assertMembership(message.chatId, userId);

    const existing = await prisma.messageReaction.findUnique({
      where: {
        messageId_userId_emoji: { messageId, userId, emoji },
      },
    });

    if (existing) {
      await prisma.messageReaction.delete({ where: { id: existing.id } });
    } else {
      await prisma.messageReaction.create({
        data: { messageId, userId, emoji },
      });
    }

    return prisma.message.findUniqueOrThrow({
      where: { id: messageId },
      include: messageInclude,
    });
  }

  async forward(messageId: string, userId: string, chatIds: string[]) {
    const original = await prisma.message.findUnique({ where: { id: messageId } });
    if (!original || original.deletedForAll) throw new AppError('Message not found', 404);
    await chatService.assertMembership(original.chatId, userId);

    const results = [];
    for (const chatId of chatIds) {
      const forwarded = await this.sendMessage(userId, {
        chatId,
        content: original.content ?? undefined,
        type: original.type,
        mediaUrl: original.mediaUrl ?? undefined,
        mediaPublicId: original.mediaPublicId ?? undefined,
        mediaMimeType: original.mediaMimeType ?? undefined,
        mediaSize: original.mediaSize ?? undefined,
      });

      await prisma.message.update({
        where: { id: forwarded.id },
        data: { forwardedFromId: original.id },
      });

      results.push(forwarded);
    }

    return results;
  }

  async markDelivered(messageId: string, userId: string) {
    const status = await prisma.messageStatus.findUnique({
      where: { messageId_userId: { messageId, userId } },
    });
    if (!status || status.status === MessageStatusType.SEEN) return status;

    return prisma.messageStatus.update({
      where: { id: status.id },
      data: { status: MessageStatusType.DELIVERED },
    });
  }

  async markSeen(chatId: string, userId: string) {
    await chatService.assertMembership(chatId, userId);

    await prisma.messageStatus.updateMany({
      where: {
        userId,
        status: { not: MessageStatusType.SEEN },
        message: { chatId, senderId: { not: userId } },
      },
      data: { status: MessageStatusType.SEEN },
    });

    await chatService.markAsRead(chatId, userId);

    return { chatId, userId, status: 'SEEN' };
  }
}

export const messageService = new MessageService();
