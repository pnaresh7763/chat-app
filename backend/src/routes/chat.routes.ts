import { Router } from 'express';
import { chatController } from '../controllers/chat.controller';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { upload } from '../middleware/upload';
import {
  createPrivateChatSchema,
  createGroupSchema,
  updateGroupSchema,
  groupMembersSchema,
  paginationSchema,
} from '../validation/schemas';

const router = Router();

router.use(authenticate);

router.get('/', validate(paginationSchema, 'query'), chatController.list);
router.post('/private', validate(createPrivateChatSchema), chatController.createPrivate);
router.post('/group', validate(createGroupSchema), chatController.createGroup);
router.get('/:chatId', chatController.getOne);
router.patch('/:chatId', validate(updateGroupSchema), chatController.updateGroup);
router.post('/:chatId/icon', upload.single('icon'), chatController.updateIcon);
router.post('/:chatId/members', validate(groupMembersSchema), chatController.addMembers);
router.delete('/:chatId/members/:memberId', chatController.removeMember);
router.post('/:chatId/leave', chatController.leave);

export default router;
