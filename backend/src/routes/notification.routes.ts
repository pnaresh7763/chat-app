import { Router } from 'express';
import {
  notificationController,
  uploadController,
} from '../controllers/notification.controller';
import { authenticate } from '../middleware/auth';
import { upload } from '../middleware/upload';
import { validate } from '../middleware/validate';
import { paginationSchema } from '../validation/schemas';

const notificationRouter = Router();
notificationRouter.use(authenticate);
notificationRouter.get('/', validate(paginationSchema, 'query'), notificationController.list);
notificationRouter.patch('/:notificationId/read', notificationController.markRead);
notificationRouter.post('/read-all', notificationController.markAllRead);

const uploadRouter = Router();
uploadRouter.use(authenticate);
uploadRouter.post('/', upload.single('file'), uploadController.upload);

export { notificationRouter, uploadRouter };
