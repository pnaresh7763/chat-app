import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { chatService } from '../services/chat.service';
import { sendSuccess } from '../utils/apiResponse';

export class ChatController {
  createPrivate = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const chat = await chatService.createPrivateChat(req.user!.id, req.body.userId);
      return sendSuccess(res, chat, 'Chat ready', 201);
    } catch (error) {
      next(error);
    }
  };

  createGroup = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const chat = await chatService.createGroup(req.user!.id, req.body);
      return sendSuccess(res, chat, 'Group created', 201);
    } catch (error) {
      next(error);
    }
  };

  list = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { page = 1, limit = 30, q } = req.query as {
        page?: number;
        limit?: number;
        q?: string;
      };
      const result = await chatService.getUserChats(
        req.user!.id,
        Number(page),
        Number(limit),
        q
      );
      return sendSuccess(res, result.chats, 'Chats fetched', 200, result.meta);
    } catch (error) {
      next(error);
    }
  };

  getOne = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const chat = await chatService.getChatById(req.params.chatId, req.user!.id);
      return sendSuccess(res, chat);
    } catch (error) {
      next(error);
    }
  };

  updateGroup = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const chat = await chatService.updateGroup(req.params.chatId, req.user!.id, req.body);
      return sendSuccess(res, chat, 'Group updated');
    } catch (error) {
      next(error);
    }
  };

  updateIcon = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.file) return sendSuccess(res, null, 'No file uploaded', 400);
      const chat = await chatService.updateGroupIcon(
        req.params.chatId,
        req.user!.id,
        req.file
      );
      return sendSuccess(res, chat, 'Group icon updated');
    } catch (error) {
      next(error);
    }
  };

  addMembers = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const chat = await chatService.addMembers(
        req.params.chatId,
        req.user!.id,
        req.body.memberIds
      );
      return sendSuccess(res, chat, 'Members added');
    } catch (error) {
      next(error);
    }
  };

  removeMember = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const chat = await chatService.removeMember(
        req.params.chatId,
        req.user!.id,
        req.params.memberId
      );
      return sendSuccess(res, chat, 'Member removed');
    } catch (error) {
      next(error);
    }
  };

  leave = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await chatService.leaveGroup(req.params.chatId, req.user!.id);
      return sendSuccess(res, result, result.message);
    } catch (error) {
      next(error);
    }
  };
}

export const chatController = new ChatController();
