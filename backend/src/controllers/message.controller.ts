import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { messageService } from '../services/message.service';
import { uploadService } from '../services/upload.service';
import { sendSuccess } from '../utils/apiResponse';
import { MessageType } from '@prisma/client';
import { emitToChat, emitToUser } from '../socket/io';
import { chatService } from '../services/chat.service';

function mimeToMessageType(mime: string): MessageType {
  if (mime.startsWith('image/')) return MessageType.IMAGE;
  if (mime.startsWith('video/')) return MessageType.VIDEO;
  if (mime.startsWith('audio/')) return MessageType.AUDIO;
  if (mime === 'application/pdf') return MessageType.PDF;
  return MessageType.TEXT;
}

export class MessageController {
  list = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { page = 1, limit = 40, q } = req.query as {
        page?: number;
        limit?: number;
        q?: string;
      };
      const result = await messageService.getMessages(
        req.params.chatId,
        req.user!.id,
        Number(page),
        Number(limit),
        q
      );
      return sendSuccess(res, result.messages, 'Messages fetched', 200, result.meta);
    } catch (error) {
      next(error);
    }
  };

  send = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      let payload = { ...req.body };

      if (req.file) {
        const uploaded = await uploadService.uploadFile(req.file, 'messages');
        const isVoice = req.body.type === 'VOICE';
        payload = {
          ...payload,
          type: isVoice ? MessageType.VOICE : mimeToMessageType(req.file.mimetype),
          mediaUrl: uploaded.url,
          mediaPublicId: uploaded.publicId,
          mediaMimeType: uploaded.mimeType,
          mediaSize: uploaded.size,
        };
      }

      const message = await messageService.sendMessage(req.user!.id, payload);

      emitToChat(message.chatId, 'receive_message', message);
      const memberIds = await chatService.getMemberIds(message.chatId);
      memberIds
        .filter((id) => id !== req.user!.id)
        .forEach((memberId) => {
          emitToUser(memberId, 'notification', {
            type: 'MESSAGE',
            chatId: message.chatId,
            message,
          });
        });

      return sendSuccess(res, message, 'Message sent', 201);
    } catch (error) {
      next(error);
    }
  };

  edit = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const message = await messageService.editMessage(
        req.params.messageId,
        req.user!.id,
        req.body.content
      );
      return sendSuccess(res, message, 'Message edited');
    } catch (error) {
      next(error);
    }
  };

  deleteForMe = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await messageService.deleteForMe(req.params.messageId, req.user!.id);
      return sendSuccess(res, result, result.message);
    } catch (error) {
      next(error);
    }
  };

  deleteForEveryone = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const message = await messageService.deleteForEveryone(
        req.params.messageId,
        req.user!.id
      );
      return sendSuccess(res, message, 'Message deleted for everyone');
    } catch (error) {
      next(error);
    }
  };

  react = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const message = await messageService.react(
        req.params.messageId,
        req.user!.id,
        req.body.emoji
      );
      return sendSuccess(res, message, 'Reaction updated');
    } catch (error) {
      next(error);
    }
  };

  forward = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const messages = await messageService.forward(
        req.params.messageId,
        req.user!.id,
        req.body.chatIds
      );
      return sendSuccess(res, messages, 'Message forwarded', 201);
    } catch (error) {
      next(error);
    }
  };

  markSeen = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await messageService.markSeen(req.params.chatId, req.user!.id);
      return sendSuccess(res, result, 'Messages marked as seen');
    } catch (error) {
      next(error);
    }
  };
}

export const messageController = new MessageController();
