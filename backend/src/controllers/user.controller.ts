import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { userService } from '../services/user.service';
import { sendSuccess } from '../utils/apiResponse';

export class UserController {
  getMe = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const user = await userService.getProfile(req.user!.id);
      return sendSuccess(res, user);
    } catch (error) {
      next(error);
    }
  };

  updateProfile = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const user = await userService.updateProfile(req.user!.id, req.body);
      return sendSuccess(res, user, 'Profile updated');
    } catch (error) {
      next(error);
    }
  };

  changePassword = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await userService.changePassword(
        req.user!.id,
        req.body.currentPassword,
        req.body.newPassword
      );
      return sendSuccess(res, result, result.message);
    } catch (error) {
      next(error);
    }
  };

  uploadAvatar = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        return sendSuccess(res, null, 'No file uploaded', 400);
      }
      const user = await userService.uploadAvatar(req.user!.id, req.file);
      return sendSuccess(res, user, 'Avatar updated');
    } catch (error) {
      next(error);
    }
  };

  search = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { q = '', page = 1, limit = 20 } = req.query as {
        q?: string;
        page?: number;
        limit?: number;
      };
      const result = await userService.searchUsers(req.user!.id, q, Number(page), Number(limit));
      return sendSuccess(res, result.users, 'Users fetched', 200, result.meta);
    } catch (error) {
      next(error);
    }
  };

  block = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await userService.blockUser(req.user!.id, req.params.userId);
      return sendSuccess(res, result, result.message);
    } catch (error) {
      next(error);
    }
  };

  unblock = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await userService.unblockUser(req.user!.id, req.params.userId);
      return sendSuccess(res, result, result.message);
    } catch (error) {
      next(error);
    }
  };

  getBlocked = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const users = await userService.getBlockedUsers(req.user!.id);
      return sendSuccess(res, users);
    } catch (error) {
      next(error);
    }
  };
}

export const userController = new UserController();
