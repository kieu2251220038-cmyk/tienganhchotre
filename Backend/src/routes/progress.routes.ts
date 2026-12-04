import { Router } from 'express';
import { completeLesson, getLessonRewardPreview, markVocabularyLearned, saveQuizAttempts, getUserRewards, getLeaderboard, getRewardConfig } from '../controllers/progress.controller';
import { claimChest, getChestStatus } from '../controllers/chest.controller';
import { verifyToken } from '../middlewares/auth.middleware';

const router = Router();

router.use(verifyToken);

// API lấy bảng xếp hạng đua rank: GET /api/progress/leaderboard
router.get('/leaderboard', getLeaderboard);
router.get('/reward-config', getRewardConfig);
router.get('/reward-preview/:lessonId', getLessonRewardPreview);

// API lưu tiến độ khi học xong 1 bài: POST /api/progress/complete
router.post('/complete', completeLesson);
router.post('/quiz-attempts', saveQuizAttempts);
router.post('/vocabulary/learned', markVocabularyLearned);

// API xem điểm thưởng/huy hiệu của bé: GET /api/progress/rewards/:userId
router.get('/rewards/:userId', getUserRewards);

// API kiểm tra và nhận phần thưởng Rương theo từng Bậc: GET/POST /api/progress/chest
router.get('/chest/status/:ageGroup', getChestStatus);
router.post('/chest/claim', claimChest);

export default router;
