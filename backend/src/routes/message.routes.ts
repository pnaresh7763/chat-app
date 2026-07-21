import { Router } from 'express';
import { messageController } from '../controllers/message.controller';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { upload } from '../middleware/upload';
import {
  sendMessageSchema,
  editMessageSchema,
  reactMessageSchema,
  forwardMessageSchema,
  paginationSchema,
} from '../validation/schemas';

const router = Router();

router.use(authenticate);

router.get('/chat/:chatId', validate(paginationSchema, 'query'), messageController.list);
router.post(
  '/',
  upload.single('file'),
  validate(sendMessageSchema),
  messageController.send
);
router.patch('/:messageId', validate(editMessageSchema), messageController.edit);
router.delete('/:messageId/me', messageController.deleteForMe);
router.delete('/:messageId/everyone', messageController.deleteForEveryone);
router.post('/:messageId/react', validate(reactMessageSchema), messageController.react);
router.post('/:messageId/forward', validate(forwardMessageSchema), messageController.forward);
router.post('/chat/:chatId/seen', messageController.markSeen);

export default router;
