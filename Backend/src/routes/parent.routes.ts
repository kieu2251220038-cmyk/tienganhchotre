import { Router } from 'express';
import {
    getChildren,
    linkChild,
    unlinkChild,
    createChild,
    getChildOverview,
    getChildActivityLog,
    getChildVocabularyProgress,
    getChildPronunciationProgress,
    getChildPronunciationHistory,
    updateStudyGoals,
    getChildSkillAssessment
} from '../controllers/parent.controller';
import { verifyToken, requireRole } from '../middlewares/auth.middleware';

const router = Router();

// Toàn bộ API Phụ huynh yêu cầu Token hợp lệ và Vai trò PARENT hoặc ADMIN
router.use(verifyToken, requireRole(['PARENT', 'ADMIN']));

// Quản lý danh sách con em
router.get('/children', getChildren);
router.get('/:parentId/children', getChildren);

// Liên kết con em an toàn hoặc tạo hồ sơ con mới
router.post('/children/link', linkChild);
router.post('/children/create', createChild);
router.delete('/children/:childId', unlinkChild);
router.post('/:parentId/children', linkChild);

// Chi tiết học tập từng con (yêu cầu quyền sở hữu hồ sơ trẻ)
router.get('/child/:childId/overview', getChildOverview);
router.get('/child/:childId/activity-log', getChildActivityLog);
router.get('/child/:childId/vocabulary-progress', getChildVocabularyProgress);
router.get('/child/:childId/pronunciation-progress', getChildPronunciationProgress);
router.get('/child/:childId/pronunciation-history', getChildPronunciationHistory);
router.put('/child/:childId/goals', updateStudyGoals);
router.get('/child/:childId/skills', getChildSkillAssessment);

export default router;
