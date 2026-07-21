import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { notificationService } from '../services/notification.service';
import { uploadService } from '../services/upload.service';
import { sendSuccess } from '../utils/apiResponse';

export class NotificationController {
  list = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { page = 1, limit = 30 } = req.query as { page?: number; limit?: number };
      const result = await notificationService.list(
        req.user!.id,
        Number(page),
        Number(limit)
      );
      return sendSuccess(
        res,
        { notifications: result.notifications, unreadCount: result.unreadCount },
        'Notifications fetched',
        200,
        result.meta
      );
    } catch (error) {
      next(error);
    }
  };

  markRead = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await notificationService.markRead(
        req.user!.id,
        req.params.notificationId
      );
      return sendSuccess(res, result, result.message);
    } catch (error) {
      next(error);
    }
  };

  markAllRead = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await notificationService.markAllRead(req.user!.id);
      return sendSuccess(res, result, result.message);
    } catch (error) {
      next(error);
    }
  };
}

export class UploadController {
  upload = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.file) return sendSuccess(res, null, 'No file uploaded', 400);
      const uploaded = await uploadService.uploadFile(req.file, 'media');
      return sendSuccess(res, uploaded, 'File uploaded', 201);
    } catch (error) {
      next(error);
    }
  };
}

export const notificationController = new NotificationController();
export const uploadController = new UploadController();
