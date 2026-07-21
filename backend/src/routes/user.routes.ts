import { Router } from 'express';
import { userController } from '../controllers/user.controller';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { upload } from '../middleware/upload';
import {
  updateProfileSchema,
  changePasswordSchema,
  paginationSchema,
} from '../validation/schemas';

const router = Router();

router.use(authenticate);

router.get('/me', userController.getMe);
router.patch('/me', validate(updateProfileSchema), userController.updateProfile);
router.post('/me/change-password', validate(changePasswordSchema), userController.changePassword);
router.post('/me/avatar', upload.single('avatar'), userController.uploadAvatar);
router.get('/search', validate(paginationSchema, 'query'), userController.search);
router.get('/blocked', userController.getBlocked);
router.post('/:userId/block', userController.block);
router.delete('/:userId/block', userController.unblock);

export default router;
