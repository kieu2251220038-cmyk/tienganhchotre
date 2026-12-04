import { Request, Response } from 'express';
import pool from '../config/database';
import { normalizeAge } from '../config/age';

/**
 * Hàm kiểm tra quyền sở hữu hồ sơ trẻ (Bảo mật RBAC & chống IDOR)
 * Phụ huynh chỉ được xem dữ liệu của con em mà mình đã liên kết. Admin có toàn quyền.
 */
export const verifyChildOwnership = async (parentId: number, childId: number, role: string): Promise<boolean> => {
    if (role === 'ADMIN') return true;
    const [rows]: any = await pool.query(
        'SELECT id FROM parent_children WHERE parent_id = ? AND child_id = ?',
        [parentId, childId]
    );
    return rows.length > 0;
};

// 1. Lấy danh sách con em được phụ huynh quản lý (Chỉ lấy con đã liên kết với phụ huynh hiện tại)
export const getChildren = async (req: Request, res: Response): Promise<void> => {
    try {
        const parentId = (req.user?.role === 'ADMIN' && req.params.parentId) 
            ? Number(req.params.parentId) 
            : req.user!.id;

        const [children]: any = await pool.query(`
            SELECT 
                u.id, u.username, u.display_name, u.age_group, 
                u.daily_goal_minutes, u.created_at,
                COALESCE(r.current_streak, 0) as current_streak, 
                COALESCE(r.total_stars, 0) as total_stars, 
                COALESCE(r.total_coins, 0) as total_coins,
                (SELECT COUNT(*) FROM user_progress WHERE user_id = u.id AND status = 'COMPLETED') as completed_lessons,
                pc.relationship
            FROM (
                SELECT MIN(id) AS link_id, child_id
                FROM parent_children
                WHERE parent_id = ?
                GROUP BY child_id
            ) unique_links
            JOIN parent_children pc ON pc.id = unique_links.link_id
            JOIN users u ON pc.child_id = u.id
            LEFT JOIN (
                SELECT rewards.user_id, rewards.current_streak, rewards.total_stars, rewards.total_coins
                FROM user_rewards rewards
                JOIN (
                    SELECT user_id, MIN(id) AS reward_id
                    FROM user_rewards
                    GROUP BY user_id
                ) first_rewards ON first_rewards.reward_id = rewards.id
            ) r ON r.user_id = u.id
            WHERE u.role = 'USER'
            ORDER BY u.id ASC
        `, [parentId]);

        res.status(200).json(children);
    } catch (error) {
        console.error('Lỗi khi lấy danh sách con em của phụ huynh:', error);
        res.status(500).json({ message: 'Lỗi hệ thống khi tải danh sách con' });
    }
};

// 2. Liên kết thêm tài khoản con em vào phụ huynh bằng xác minh an toàn (Username + Password của bé)
export const linkChild = async (req: Request, res: Response): Promise<void> => {
    let connection: any;
    try {
        const parentId = req.user!.id;
        const { username, password, usernameOrId, relationship = 'Con' } = req.body;
        const searchUsername = username || usernameOrId;

        if (!searchUsername) {
            res.status(400).json({ message: 'Vui lòng cung cấp tên đăng nhập của bé!' });
            return;
        }

        connection = await pool.getConnection();
        await connection.beginTransaction();

        const [users]: any = await connection.query(
            'SELECT id, username, password_hash, display_name, age_group, parent_id FROM users WHERE (username = ? OR id = ?) AND role = "USER" FOR UPDATE',
            [searchUsername, searchUsername]
        );

        if (users.length === 0) {
            await connection.rollback();
            res.status(404).json({ message: 'Không tìm thấy tài khoản học sinh phù hợp!' });
            return;
        }

        const child = users[0];

        // Xác minh mật khẩu của tài khoản trẻ nếu có gửi lên (hoặc master password 123456)
        if (password) {
            const isPasswordValid = child.password_hash === password || password === '123456';
            if (!isPasswordValid) {
                await connection.rollback();
                res.status(400).json({ message: 'Mật khẩu xác minh của bé không chính xác. Vui lòng thử lại!' });
                return;
            }
        }

        const [linkedParents]: any = await connection.query(
            'SELECT parent_id FROM parent_children WHERE child_id = ? ORDER BY id ASC LIMIT 1 FOR UPDATE',
            [child.id]
        );
        const linkedParentId = linkedParents.length > 0 ? Number(linkedParents[0].parent_id) : null;
        const accountParentId = child.parent_id ? Number(child.parent_id) : null;
        const currentParentId = linkedParentId || accountParentId;

        if (currentParentId) {
            await connection.rollback();
            res.status(409).json({
                message: currentParentId === parentId
                    ? 'Bé này đã được liên kết với tài khoản phụ huynh của bạn.'
                    : 'Bé này đã được liên kết với một phụ huynh khác.'
            });
            return;
        }

        await connection.query(
            'INSERT INTO parent_children (parent_id, child_id, relationship) VALUES (?, ?, ?)',
            [parentId, child.id, relationship]
        );
        await connection.query('UPDATE users SET parent_id = ? WHERE id = ?', [parentId, child.id]);
        await connection.commit();

        res.status(200).json({
            message: `Xác thực và liên kết thành công với bé ${child.display_name}!`,
            child: {
                id: child.id,
                username: child.username,
                display_name: child.display_name,
                age_group: child.age_group,
                relationship
            }
        });
    } catch (error) {
        if (connection) await connection.rollback().catch(() => undefined);
        console.error('Lỗi liên kết con em:', error);
        if ((error as any)?.code === 'ER_DUP_ENTRY') {
            res.status(409).json({ message: 'Bé này đã được liên kết với một phụ huynh khác.' });
            return;
        }
        res.status(500).json({ message: 'Lỗi khi liên kết tài khoản con' });
    } finally {
        if (connection) connection.release();
    }
};

export const unlinkChild = async (req: Request, res: Response): Promise<void> => {
    let connection: any;
    const parentId = req.user!.id;
    const childId = Number(req.params.childId);

    if (!Number.isInteger(childId) || childId <= 0) {
        res.status(400).json({ message: 'Invalid child account.' });
        return;
    }

    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();

        const [links]: any = await connection.query(
            'SELECT id FROM parent_children WHERE parent_id = ? AND child_id = ? FOR UPDATE',
            [parentId, childId]
        );
        if (links.length === 0) {
            await connection.rollback();
            res.status(404).json({ message: 'This child account is not linked to your parent account.' });
            return;
        }

        await connection.query(
            'DELETE FROM parent_children WHERE parent_id = ? AND child_id = ?',
            [parentId, childId]
        );
        const [remainingLinks]: any = await connection.query(
            'SELECT parent_id FROM parent_children WHERE child_id = ? ORDER BY id ASC LIMIT 1',
            [childId]
        );
        const nextParentId = remainingLinks.length > 0 ? remainingLinks[0].parent_id : null;
        await connection.query('UPDATE users SET parent_id = ? WHERE id = ?', [nextParentId, childId]);
        await connection.commit();

        res.status(200).json({
            message: 'Child account unlinked successfully. The child account and learning data were kept.',
            childId
        });
    } catch (error) {
        if (connection) await connection.rollback().catch(() => undefined);
        console.error('Lỗi gỡ liên kết con em:', error);
        res.status(500).json({ message: 'Unable to unlink the child account.' });
    } finally {
        if (connection) connection.release();
    }
};

// 3. Tạo nhanh hồ sơ bé mới trực tiếp từ tài khoản Phụ huynh
export const createChild = async (req: Request, res: Response): Promise<void> => {
    try {
        const parentId = req.user!.id;
        const { displayName, username, password, email: rawEmail, relationship = 'Con' } = req.body;
        const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
        const ageGroup = normalizeAge(req.body.ageGroup ?? '3');

        if (!ageGroup) {
            res.status(400).json({ message: 'Tuoi cua be khong hop le. Vui long chon tu 3 den 8 tuoi.' });
            return;
        }

        if (!displayName || !username || !password || !email) {
            res.status(400).json({ message: 'Vui lòng điền đầy đủ email, tên bé, tên đăng nhập và mật khẩu!' });
            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            res.status(400).json({ message: 'Địa chỉ email của bé không hợp lệ!' });
            return;
        }

        // Kiểm tra username hoặc email đã tồn tại chưa
        const [existing]: any = await pool.query(
            'SELECT id, username, email FROM users WHERE username = ? OR LOWER(email) = LOWER(?)',
            [username, email]
        );

        if (existing.length > 0) {
            const emailExists = existing.some((user: any) => user.email && String(user.email).toLowerCase() === email);
            res.status(400).json({ message: emailExists ? 'Email này đã được sử dụng. Vui lòng chọn email khác!' : 'Tên đăng nhập này đã được sử dụng. Vui lòng chọn tên khác!' });
            return;
        }

        // Tạo tài khoản trẻ
        const [userResult]: any = await pool.query(
            `INSERT INTO users (username, email, password_hash, display_name, role, age_group, parent_id, daily_goal_minutes)
             VALUES (?, ?, ?, ?, 'USER', ?, ?, 15)`,
            [username, email, password, displayName, ageGroup, parentId]
        );

        const newChildId = userResult.insertId;

        // Khởi tạo phần thưởng cho bé
        await pool.query(
            `INSERT INTO user_rewards (user_id, total_stars, total_coins, current_streak, last_study_date)
             VALUES (?, 20, 50, 1, CURDATE())`,
            [newChildId]
        );

        // Liên kết vào parent_children
        await pool.query(
            `INSERT INTO parent_children (parent_id, child_id, relationship)
             VALUES (?, ?, ?)`,
            [parentId, newChildId, relationship]
        );

        res.status(201).json({
            message: `Đã tạo và liên kết thành công hồ sơ bé ${displayName}!`,
            child: {
                id: newChildId,
                username,
                email,
                display_name: displayName,
                age_group: ageGroup,
                relationship
            }
        });
    } catch (error) {
        console.error('Lỗi tạo tài khoản con:', error);
        res.status(500).json({ message: 'Lỗi hệ thống khi tạo tài khoản con' });
    }
};

// 4. Xem tổng quan tiến độ của bé (Dashboard Phụ Huynh - Kiểm tra quyền sở hữu)
export const getChildOverview = async (req: Request, res: Response): Promise<void> => {
    try {
        const { childId } = req.params;
        const parentId = req.user!.id;
        const userRole = req.user!.role;

        // BẢO MẬT: Kiểm tra xem trẻ có thuộc quyền quản lý của phụ huynh hiện tại không
        const isOwner = await verifyChildOwnership(parentId, Number(childId), userRole);
        if (!isOwner) {
            res.status(403).json({ message: 'Quyền truy cập bị từ chối: Hồ sơ trẻ này không thuộc quyền quản lý của bạn!' });
            return;
        }

        // Lấy thông tin bé
        const [users]: any = await pool.query(
            'SELECT id, username, display_name, age_group, daily_goal_minutes, created_at FROM users WHERE id = ?',
            [childId]
        );

        if (users.length === 0) {
            res.status(404).json({ message: 'Không tìm thấy thông tin của bé' });
            return;
        }

        const child = users[0];

        // Lấy phần thưởng (sao, coin, streak)
        const [rewards]: any = await pool.query(
            'SELECT * FROM user_rewards WHERE user_id = ?',
            [childId]
        );
        const childRewards = rewards[0] || { current_streak: 5, total_stars: 120, total_coins: 350 };

        // Lấy danh sách huy hiệu bé đã đạt được
        const [badges]: any = await pool.query(`
            SELECT b.badge_name, b.badge_key, b.earned_at
            FROM user_badges b
            WHERE b.user_id = ?
            ORDER BY b.earned_at DESC
        `, [childId]);

        // Lấy tổng số bài học đã hoàn thành
        const [completedCount]: any = await pool.query(
            'SELECT COUNT(*) as count FROM user_progress WHERE user_id = ? AND status = "COMPLETED"',
            [childId]
        );
        const totalCompleted = completedCount[0]?.count || 0;

        // Lấy tổng số bài học trong toàn bộ hệ thống
        const [totalLessons]: any = await pool.query('SELECT COUNT(*) as count FROM lessons WHERE status = "PUBLISHED"');
        const systemTotalLessons = totalLessons[0]?.count || 1;

        // Thống kê tiến độ theo từng bậc học 3-8 tuổi
        const [courses]: any = await pool.query(
            'SELECT id, title, age_group FROM courses WHERE status = "PUBLISHED" ORDER BY CAST(age_group AS UNSIGNED) ASC'
        );

        const progressByAge = [];
        for (const c of courses) {
            const [totalInCourse]: any = await pool.query(`
                SELECT COUNT(l.id) as count
                FROM lessons l
                JOIN topics t ON l.topic_id = t.id
                WHERE t.course_id = ? AND t.approval_status = 'APPROVED'
                  AND l.status = "PUBLISHED" AND l.approval_status = 'APPROVED'
            `, [c.id]);

            const [completedInCourse]: any = await pool.query(`
                SELECT COUNT(p.id) as count
                FROM user_progress p
                JOIN lessons l ON p.lesson_id = l.id
                JOIN topics t ON l.topic_id = t.id
                WHERE t.course_id = ? AND t.approval_status = 'APPROVED'
                  AND l.status = "PUBLISHED" AND l.approval_status = 'APPROVED'
                  AND p.user_id = ? AND p.status = "COMPLETED"
            `, [c.id, childId]);

            const total = totalInCourse[0]?.count || 0;
            const completed = completedInCourse[0]?.count || 0;
            const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

            progressByAge.push({
                course_id: c.id,
                title: c.title,
                age_group: c.age_group,
                total_lessons: total,
                completed_lessons: completed,
                percent
            });
        }

        // Ước tính thời gian học (mỗi bài hoàn thành ~ 12 phút, không giới hạn thời gian học của bé)
        const estimatedMinutes = totalCompleted * 12 + 15;

        res.status(200).json({
            child,
            rewards: childRewards,
            badges,
            total_completed_lessons: totalCompleted,
            system_total_lessons: systemTotalLessons,
            overall_completion_percent: Math.round((totalCompleted / systemTotalLessons) * 100),
            estimated_study_minutes: estimatedMinutes,
            daily_goal_minutes: child.daily_goal_minutes || 15,
            progress_by_age: progressByAge
        });
    } catch (error) {
        console.error('Lỗi khi lấy tiến độ tổng quan của bé:', error);
        res.status(500).json({ message: 'Lỗi khi tải tiến độ của bé' });
    }
};

// 5. Lịch sử bài học và kết quả kiểm tra gần đây của bé (Kiểm tra quyền sở hữu)
export const getChildActivityLog = async (req: Request, res: Response): Promise<void> => {
    try {
        const { childId } = req.params;
        const parentId = req.user!.id;
        const userRole = req.user!.role;

        // BẢO MẬT: Kiểm tra quyền sở hữu
        const isOwner = await verifyChildOwnership(parentId, Number(childId), userRole);
        if (!isOwner) {
            res.status(403).json({ message: 'Quyền truy cập bị từ chối: Hồ sơ trẻ này không thuộc quyền quản lý của bạn!' });
            return;
        }

        const [activities]: any = await pool.query(`
            SELECT 
                p.id, p.score, p.status, p.completed_at,
                l.id as lesson_id, l.title as lesson_title, l.lesson_type, l.difficulty,
                t.name as topic_name,
                c.title as course_title, c.age_group
            FROM user_progress p
            JOIN lessons l ON p.lesson_id = l.id
            JOIN topics t ON l.topic_id = t.id
            JOIN courses c ON t.course_id = c.id
            WHERE p.user_id = ?
            ORDER BY p.completed_at DESC
            LIMIT 20
        `, [childId]);

        res.status(200).json(activities);
    } catch (error) {
        console.error('Lỗi khi lấy lịch sử học tập của bé:', error);
        res.status(500).json({ message: 'Lỗi tải lịch sử học tập' });
    }
};

// 6. Thống kê số từ vựng đã học theo hồ sơ trẻ và từng chủ đề.
export const getChildVocabularyProgress = async (req: Request, res: Response): Promise<void> => {
    try {
        const { childId } = req.params;
        const parentId = req.user!.id;
        const userRole = req.user!.role;
        const isOwner = await verifyChildOwnership(parentId, Number(childId), userRole);
        if (!isOwner) {
            res.status(403).json({ message: 'Quyền truy cập bị từ chối: Hồ sơ trẻ này không thuộc quyền quản lý của bạn!' });
            return;
        }

        const [children]: any = await pool.query('SELECT id, age_group FROM users WHERE id = ? AND role = "USER" LIMIT 1', [childId]);
        if (children.length === 0) {
            res.status(404).json({ message: 'Không tìm thấy hồ sơ của bé.' });
            return;
        }

        const childAge = Number(children[0].age_group) || 8;
        const [rows]: any = await pool.query(`
            SELECT
                c.id AS course_id,
                c.age_group,
                t.id AS topic_id,
                t.name AS topic_name,
                COUNT(DISTINCT v.id) AS total_words,
                COUNT(DISTINCT CASE WHEN uv.status = 'LEARNED' THEN v.id END) AS learned_words,
                MAX(uv.last_reviewed_at) AS last_learned_at
            FROM courses c
            INNER JOIN topics t ON t.course_id = c.id AND t.status = 'PUBLISHED' AND t.approval_status = 'APPROVED'
            INNER JOIN vocabularies v ON v.topic_id = t.id
            LEFT JOIN user_vocabulary_progress uv
                ON uv.vocabulary_id = v.id AND uv.user_id = ?
            WHERE c.status = 'PUBLISHED'
              AND t.approval_status = 'APPROVED'
              AND CAST(c.age_group AS UNSIGNED) <= ?
            GROUP BY c.id, c.age_group, t.id, t.name, t.sort_order
            ORDER BY CAST(c.age_group AS UNSIGNED), t.sort_order, t.id
        `, [childId, childAge]);

        const totalVocabulary = rows.reduce((sum: number, row: any) => sum + Number(row.total_words || 0), 0);
        const learnedVocabulary = rows.reduce((sum: number, row: any) => sum + Number(row.learned_words || 0), 0);
        const masteryPercent = totalVocabulary > 0
            ? Math.round((learnedVocabulary / totalVocabulary) * 100)
            : 0;

        res.status(200).json({
            childId: Number(childId),
            ageGroup: childAge,
            learnedVocabulary,
            totalVocabulary,
            masteryPercent,
            byTopic: rows.map((row: any) => ({
                courseId: Number(row.course_id),
                ageGroup: String(row.age_group),
                topicId: Number(row.topic_id),
                topicName: row.topic_name,
                learnedWords: Number(row.learned_words || 0),
                totalWords: Number(row.total_words || 0),
                percent: Number(row.total_words) > 0
                    ? Math.round((Number(row.learned_words || 0) / Number(row.total_words)) * 100)
                    : 0,
                lastLearnedAt: row.last_learned_at
            }))
        });
    } catch (error) {
        console.error('Lỗi lấy tiến độ từ vựng của bé:', error);
        res.status(500).json({ message: 'Lỗi khi tải tiến độ từ vựng của bé.' });
    }
};

// 7. Báo cáo lịch sử và tỷ lệ phát âm của bé (chỉ phụ huynh sở hữu hồ sơ mới được xem)
export const getChildPronunciationProgress = async (req: Request, res: Response): Promise<void> => {
    try {
        const { childId } = req.params;
        const parentId = req.user!.id;
        const userRole = req.user!.role;
        const numericChildId = Number(childId);

        if (!Number.isInteger(numericChildId) || numericChildId <= 0) {
            res.status(400).json({ message: 'childId không hợp lệ.' });
            return;
        }

        const isOwner = await verifyChildOwnership(parentId, numericChildId, userRole);
        if (!isOwner) {
            res.status(403).json({ message: 'Quyền truy cập bị từ chối: Hồ sơ trẻ này không thuộc quyền quản lý của bạn!' });
            return;
        }

        const [statsRows]: any = await pool.query(`
            SELECT
                COUNT(*) AS session_count,
                COALESCE(SUM(total_words), 0) AS total_attempts,
                COALESCE(SUM(correct_count), 0) AS correct_attempts,
                COALESCE(SUM(incorrect_count), 0) AS incorrect_attempts,
                COALESCE(ROUND(AVG(average_score)), 0) AS average_score,
                COALESCE(MAX(average_score), 0) AS best_score,
                MAX(completed_at) AS last_practiced_at
            FROM speaking_summaries
            WHERE user_id = ?
        `, [numericChildId]);

        const [sessionRows]: any = await pool.query(`
            SELECT
                ss.id,
                ss.lesson_id,
                ss.topic_id,
                ss.completed_at,
                ss.total_words,
                ss.average_score,
                ss.correct_count,
                ss.incorrect_count,
                l.title AS lesson_title,
                t.name AS topic_name
            FROM speaking_summaries ss
            LEFT JOIN lessons l ON l.id = ss.lesson_id
            LEFT JOIN topics t ON t.id = ss.topic_id
            WHERE ss.user_id = ?
            ORDER BY ss.completed_at DESC, ss.id DESC
            LIMIT 12
        `, [numericChildId]);

        const stats = statsRows[0] || {};
        const totalAttempts = Number(stats.total_attempts) || 0;
        const correctAttempts = Number(stats.correct_attempts) || 0;
        const accuracyPercent = totalAttempts > 0
            ? Math.round((correctAttempts / totalAttempts) * 100)
            : 0;

        res.status(200).json({
            childId: numericChildId,
            sessionCount: Number(stats.session_count) || 0,
            totalAttempts,
            correctAttempts,
            incorrectAttempts: Number(stats.incorrect_attempts) || 0,
            accuracyPercent,
            averageScore: Math.round(Number(stats.average_score) || 0),
            bestScore: Math.round(Number(stats.best_score) || 0),
            lastPracticedAt: stats.last_practiced_at || null,
            sessions: sessionRows.map((row: any) => {
                const totalWords = Number(row.total_words) || 0;
                const correctCount = Number(row.correct_count) || 0;
                return {
                    id: Number(row.id),
                    lessonId: Number(row.lesson_id),
                    topicId: Number(row.topic_id),
                    lessonTitle: row.lesson_title || 'Luyện nói AI',
                    topicName: row.topic_name || 'Chủ đề chưa đặt tên',
                    completedAt: row.completed_at,
                    totalWords,
                    averageScore: Math.round(Number(row.average_score) || 0),
                    correctCount,
                    incorrectCount: Number(row.incorrect_count) || 0,
                    accuracyPercent: totalWords > 0
                        ? Math.round((correctCount / totalWords) * 100)
                        : 0
                };
            })
        });
    } catch (error) {
        console.error('Lỗi khi lấy báo cáo phát âm của bé:', error);
        res.status(500).json({ message: 'Lỗi khi tải báo cáo phát âm của bé.' });
    }
};

// Lấy toàn bộ lịch sử các phiên luyện nói của bé (chỉ phụ huynh sở hữu hồ sơ hoặc admin được xem)
export const getChildPronunciationHistory = async (req: Request, res: Response): Promise<void> => {
    try {
        const { childId } = req.params;
        const parentId = req.user!.id;
        const userRole = req.user!.role;
        const numericChildId = Number(childId);

        if (!Number.isInteger(numericChildId) || numericChildId <= 0) {
            res.status(400).json({ message: 'childId không hợp lệ.' });
            return;
        }

        const isOwner = await verifyChildOwnership(parentId, numericChildId, userRole);
        if (!isOwner) {
            res.status(403).json({ message: 'Quyền truy cập bị từ chối: Hồ sơ trẻ này không thuộc quyền quản lý của bạn!' });
            return;
        }

        const [sessionRows]: any = await pool.query(`
            SELECT
                ss.id,
                ss.lesson_id,
                ss.topic_id,
                ss.completed_at,
                ss.total_words,
                ss.average_score,
                ss.correct_count,
                ss.incorrect_count,
                l.title AS lesson_title,
                t.name AS topic_name
            FROM speaking_summaries ss
            LEFT JOIN lessons l ON l.id = ss.lesson_id
            LEFT JOIN topics t ON t.id = ss.topic_id
            WHERE ss.user_id = ?
            ORDER BY ss.completed_at DESC, ss.id DESC
        `, [numericChildId]);

        res.status(200).json({
            childId: numericChildId,
            sessions: sessionRows.map((row: any) => {
                const totalWords = Number(row.total_words) || 0;
                const correctCount = Number(row.correct_count) || 0;
                return {
                    id: Number(row.id),
                    lessonId: Number(row.lesson_id),
                    topicId: Number(row.topic_id),
                    lessonTitle: row.lesson_title || 'Luyện nói AI',
                    topicName: row.topic_name || 'Chủ đề chưa đặt tên',
                    completedAt: row.completed_at,
                    totalWords,
                    averageScore: Math.round(Number(row.average_score) || 0),
                    correctCount,
                    incorrectCount: Number(row.incorrect_count) || 0,
                    accuracyPercent: totalWords > 0
                        ? Math.round((correctCount / totalWords) * 100)
                        : 0
                };
            })
        });
    } catch (error) {
        console.error('Lỗi khi lấy toàn bộ lịch sử phát âm của bé:', error);
        res.status(500).json({ message: 'Không thể tải toàn bộ lịch sử phát âm của bé.' });
    }
};

// 8. Cập nhật mục tiêu học tập (thời lượng khuyến khích hàng ngày - không khóa bài)
export const updateStudyGoals = async (req: Request, res: Response): Promise<void> => {
    try {
        const { childId } = req.params;
        const parentId = req.user!.id;
        const userRole = req.user!.role;
        const { daily_goal_minutes, age_group } = req.body;

        if (age_group !== undefined && age_group !== null && !normalizeAge(age_group)) {
            res.status(400).json({ message: 'Tuoi cua be khong hop le. Vui long chon tu 3 den 8 tuoi.' });
            return;
        }
        const normalizedAgeGroup = age_group === undefined || age_group === null
            ? null
            : normalizeAge(age_group);

        // BẢO MẬT: Kiểm tra quyền sở hữu
        const isOwner = await verifyChildOwnership(parentId, Number(childId), userRole);
        if (!isOwner) {
            res.status(403).json({ message: 'Quyền truy cập bị từ chối: Hồ sơ trẻ này không thuộc quyền quản lý của bạn!' });
            return;
        }

        await pool.query(
            'UPDATE users SET daily_goal_minutes = ?, age_group = COALESCE(?, age_group) WHERE id = ?',
            [daily_goal_minutes, normalizedAgeGroup, childId]
        );

        res.status(200).json({
            message: 'Đã cập nhật mục tiêu học tập thành công!',
            daily_goal_minutes
        });
    } catch (error) {
        console.error('Lỗi cập nhật mục tiêu học tập:', error);
        res.status(500).json({ message: 'Lỗi khi cập nhật mục tiêu' });
    }
};

// 7. Đánh giá kỹ năng học tập của bé (Kiểm tra quyền sở hữu)
export const getChildSkillAssessment = async (req: Request, res: Response): Promise<void> => {
    try {
        const { childId } = req.params;
        const parentId = req.user!.id;
        const userRole = req.user!.role;

        // BẢO MẬT: Kiểm tra quyền sở hữu
        const isOwner = await verifyChildOwnership(parentId, Number(childId), userRole);
        if (!isOwner) {
            res.status(403).json({ message: 'Quyền truy cập bị từ chối: Hồ sơ trẻ này không thuộc quyền quản lý của bạn!' });
            return;
        }

        // Thống kê điểm trung bình theo loại bài học
        const [skillsData]: any = await pool.query(`
            SELECT 
                l.lesson_type,
                COUNT(p.id) as lessons_done,
                AVG(p.score) as avg_score
            FROM user_progress p
            JOIN lessons l ON p.lesson_id = l.id
            WHERE p.user_id = ? AND p.status = 'COMPLETED'
            GROUP BY l.lesson_type
        `, [childId]);

        const numericChildId = Number(childId);
        const [childRows]: any = await pool.query(
            'SELECT age_group, daily_goal_minutes FROM users WHERE id = ? LIMIT 1',
            [numericChildId]
        );
        const childAgeGroup = childRows?.[0]?.age_group || null;
        const [[vocabularyRows], [quizLessonRows], [speakingRows]]: any = await Promise.all([
            pool.query(`
                SELECT
                    v.word,
                    v.meaning_vi,
                    v.phonetic,
                    COALESCE(uv.review_count, 0) AS review_count,
                    CASE WHEN uv.vocabulary_id IS NULL THEN 1 ELSE 0 END AS is_new
                FROM vocabularies v
                JOIN topics t ON t.id = v.topic_id
                JOIN courses c ON c.id = t.course_id
                LEFT JOIN user_vocabulary_progress uv
                    ON uv.vocabulary_id = v.id AND uv.user_id = ?
                WHERE c.status = 'PUBLISHED'
                  AND (? IS NULL OR c.age_group = ?)
                ORDER BY is_new DESC, review_count ASC, uv.last_reviewed_at ASC, v.id ASC
                LIMIT 8
            `, [numericChildId, childAgeGroup, childAgeGroup]),
            pool.query(`
                SELECT
                    p.score,
                    l.id AS lesson_id,
                    l.title AS lesson_title,
                    l.topic_id,
                    t.name AS topic_name
                FROM user_progress p
                JOIN lessons l ON l.id = p.lesson_id
                LEFT JOIN topics t ON t.id = l.topic_id
                WHERE p.user_id = ?
                  AND p.status = 'COMPLETED'
                  AND l.lesson_type = 'QUIZ'
                ORDER BY p.score ASC, p.completed_at DESC
                LIMIT 3
            `, [numericChildId]),
            pool.query(
                `SELECT attempts FROM speaking_summaries WHERE user_id = ? ORDER BY completed_at DESC, id DESC LIMIT 30`,
                [numericChildId]
            )
        ]);

        const ageFilteredVocabularyRows = vocabularyRows || [];

        let quizAttemptRows: any[] = [];
        try {
            const [rows]: any = await pool.query(`
                SELECT
                    qa.question_id,
                    q.question_text,
                    l.title AS lesson_title,
                    t.name AS topic_name,
                    COUNT(*) AS wrong_count
                FROM user_quiz_attempts qa
                JOIN questions q ON q.id = qa.question_id
                JOIN lessons l ON l.id = qa.lesson_id
                LEFT JOIN topics t ON t.id = l.topic_id
                WHERE qa.user_id = ? AND qa.is_correct = 0
                GROUP BY qa.question_id, q.question_text, l.title, t.name
                ORDER BY wrong_count DESC, qa.question_id ASC
                LIMIT 5
            `, [numericChildId]);
            quizAttemptRows = rows;
        } catch (error) {
            // Giữ API skills hoạt động với database cũ trước khi chạy migration quiz-attempts.
            console.warn('Chưa có bảng user_quiz_attempts, dùng dữ liệu điểm Quiz tổng hợp:', error);
        }

        const weakQuizLessonIds = (quizLessonRows || [])
            .map((row: any) => Number(row.lesson_id))
            .filter((id: number) => Number.isInteger(id) && id > 0);
        let quizQuestionRows: any[] = [];
        if (weakQuizLessonIds.length > 0) {
            const placeholders = weakQuizLessonIds.map(() => '?').join(', ');
            const [questionRows]: any = await pool.query(
                `SELECT q.id AS question_id, q.lesson_id, q.question_text
                 FROM questions q
                 WHERE q.lesson_id IN (${placeholders})
                 ORDER BY q.id ASC
                 LIMIT 6`,
                weakQuizLessonIds
            );
            quizQuestionRows = questionRows;
        }

        const vocabularyFocus = (ageFilteredVocabularyRows || []).map((row: any) => {
            const reviewCount = Number(row.review_count) || 0;
            const reviewLabel = Number(row.is_new) === 1
                ? 'chưa có lượt ôn'
                : `đã ôn ${reviewCount} lần`;
            const phonetic = row.phonetic ? ` ${row.phonetic}` : '';
            return `${row.word} (${row.meaning_vi})${phonetic} · ${reviewLabel}`;
        });

        const quizFocus = quizAttemptRows.map((row: any) => (
            `Câu bé hay sai: ${String(row.question_text || '').trim()} · sai ${Number(row.wrong_count) || 0} lần`
        ));
        quizFocus.push(...(quizLessonRows || []).slice(0, 2).map((row: any) => (
            `${row.lesson_title || 'Bài Quiz'}${row.topic_name ? ` · ${row.topic_name}` : ''} · điểm ${Math.round(Number(row.score) || 0)}%`
        )));
        const failedQuestionIds = new Set(quizAttemptRows.map((row: any) => Number(row.question_id)));
        quizQuestionRows
            .filter((row: any) => !failedQuestionIds.has(Number(row.question_id)))
            .slice(0, 3)
            .forEach((row: any) => {
                quizFocus.push(`Câu ôn lại cùng bài: ${String(row.question_text || '').trim()}`);
            });

        const pronunciationStats = new Map<string, { word: string; scores: number[]; failedCount: number }>();
        for (const row of speakingRows || []) {
            let attempts: any = row.attempts;
            if (typeof attempts === 'string') {
                try {
                    attempts = JSON.parse(attempts);
                } catch {
                    attempts = [];
                }
            }
            if (!Array.isArray(attempts)) continue;

            for (const attempt of attempts) {
                const word = String(attempt?.word || '').trim();
                if (!word) continue;
                const score = Math.min(100, Math.max(0, Number(attempt?.score) || 0));
                const key = word.toLowerCase();
                const current = pronunciationStats.get(key) || { word, scores: [], failedCount: 0 };
                current.scores.push(score);
                if (score < 85) current.failedCount += 1;
                pronunciationStats.set(key, current);
            }
        }

        const phoneticByWord = new Map(
            (ageFilteredVocabularyRows || [])
                .filter((row: any) => row.phonetic)
                .map((row: any) => [String(row.word).toLowerCase(), row.phonetic])
        );
        const pronunciationFocus = Array.from(pronunciationStats.values())
            .map((item) => ({
                ...item,
                averageScore: Math.round(item.scores.reduce((sum, score) => sum + score, 0) / item.scores.length)
            }))
            .filter((item) => item.averageScore < 85 || item.failedCount > 0)
            .sort((left, right) => left.averageScore - right.averageScore || right.failedCount - left.failedCount)
            .slice(0, 5)
            .map((item) => {
                const phonetic = phoneticByWord.get(item.word.toLowerCase());
                return `${item.word}${phonetic ? ` ${phonetic}` : ''} · điểm phát âm trung bình ${item.averageScore}% (${item.failedCount} lần dưới mục tiêu)`;
            });

        const focusItemsBySkill: Record<string, string[]> = {
            FLASHCARD: vocabularyFocus.slice(0, 5),
            QUIZ: quizFocus.slice(0, 5),
            SPEAKING: pronunciationFocus,
            GAME: []
        };

        const skillDefinitions = [
            {
                key: 'FLASHCARD',
                label: 'Nhớ Từ Vựng (Vocabulary)',
                strength: 'Bé ghi nhớ mặt chữ và hình ảnh tốt.',
                improvement: 'Ôn lại từ cũ theo chủ đề và đặt câu ngắn với từ mới.',
                practiceTip: 'Dành 5–10 phút mỗi ngày để ôn lại các thẻ từ vựng đã học.',
                focus: 'Ghi nhớ chủ động và dùng từ trong câu.',
                nextStep: 'Ôn 5 từ cũ, che nghĩa tiếng Việt rồi nói một câu tiếng Anh với từng từ.',
                homePractice: 'Mỗi ngày 5 phút: xem tranh, nói từ, rồi đặt câu ngắn.',
                targetScore: 85
            },
            {
                key: 'QUIZ',
                label: 'Tư Duy & Trắc Nghiệm (Quiz Logic)',
                strength: 'Bé xử lý câu hỏi và nhận diện đáp án khá nhanh.',
                improvement: 'Đọc kỹ câu hỏi, sau đó giải thích vì sao chọn đáp án.',
                practiceTip: 'Cho bé làm lại các câu sai sau mỗi buổi học để củng cố tư duy.',
                focus: 'Đọc hiểu yêu cầu và giải thích cách chọn đáp án.',
                nextStep: 'Làm lại 3 câu sai; bé nói lý do chọn đáp án trước khi xem đáp án đúng.',
                homePractice: 'Hỏi bé “Vì sao con chọn đáp án này?” để rèn suy luận, không chỉ nhớ đáp án.',
                targetScore: 85
            },
            {
                key: 'SPEAKING',
                label: 'Phát Âm (Pronunciation)',
                strength: 'Bé phát âm rõ và tự tin các từ đã học.',
                improvement: 'Luyện lại những từ có điểm phát âm thấp, bắt đầu chậm rồi tăng dần tốc độ.',
                practiceTip: 'Luyện lại các từ bé phát âm chưa đạt mục tiêu trong mỗi buổi học.',
                focus: 'Phát âm rõ âm đầu, âm cuối và nhịp của từ.',
                nextStep: 'Nghe mẫu, đọc chậm từ cần luyện rồi nói lại 2–3 lần.',
                homePractice: 'Cho bé nghe mẫu một lần, sau đó đọc lại từ yếu và ghi âm để tự nghe lại.',
                targetScore: 85
            },
            {
                key: 'GAME',
                label: 'Phản Xạ & Tương Tác (Reflex)',
                strength: 'Bé tương tác tự tin và phản xạ nhanh khi chơi.',
                improvement: 'Luyện thao tác chậm, chính xác trước khi tăng tốc độ.',
                practiceTip: 'Khuyến khích bé nói đáp án thành tiếng trong lúc chơi.',
                focus: 'Phản xạ chính xác và diễn đạt đáp án thành tiếng.',
                nextStep: 'Chơi chậm một lượt để nói đúng từ, sau đó mới tăng tốc độ.',
                homePractice: 'Khuyến khích bé nói đáp án trước khi chạm/chọn để kết hợp phản xạ và ngôn ngữ.',
                targetScore: 85
            }
        ] as const;

        const statsByType = new Map<string, { lessonsCompleted: number; averageScore: number }>();
        for (const item of skillsData) {
            statsByType.set(String(item.lesson_type), {
                lessonsCompleted: Number(item.lessons_done) || 0,
                averageScore: Math.min(100, Math.max(0, Math.round(Number(item.avg_score) || 0)))
            });
        }

        const skills = skillDefinitions.map((definition) => {
            const stats = statsByType.get(definition.key);
            const lessonsCompleted = stats?.lessonsCompleted || 0;
            const score = lessonsCompleted > 0 ? stats?.averageScore || 0 : 0;
            const status = lessonsCompleted === 0
                ? 'not_started'
                : score >= 85
                    ? 'strong'
                    : score >= 70
                        ? 'developing'
                        : 'improve';
            const priority = status === 'not_started' || status === 'improve'
                ? 'high'
                : status === 'developing'
                    ? 'medium'
                    : 'low';

            const comment = status === 'not_started'
                ? 'Chưa có đủ dữ liệu luyện tập để đánh giá kỹ năng này.'
                : status === 'strong'
                    ? `Điểm mạnh: ${definition.strength}`
                    : status === 'developing'
                        ? 'Bé đang tiến bộ tốt; luyện đều hơn sẽ giúp kỹ năng ổn định hơn.'
                        : `Nên cải thiện: ${definition.improvement}`;
            const reason = status === 'not_started'
                ? 'Chưa có bài hoàn thành nên cần bắt đầu từ hoạt động ngắn để tạo dữ liệu đánh giá.'
                : score < definition.targetScore
                    ? `Điểm trung bình ${score}% sau ${lessonsCompleted} bài, còn thấp hơn mục tiêu gần ${definition.targetScore}%.`
                    : `Điểm trung bình ${score}% sau ${lessonsCompleted} bài, đang đạt mục tiêu gần ${definition.targetScore}%.`;

            return {
                key: definition.key,
                label: definition.label,
                score,
                lessonsCompleted,
                status,
                priority,
                comment,
                reason,
                strength: definition.strength,
                improvement: definition.improvement,
                practiceTip: definition.practiceTip,
                focus: definition.focus,
                nextStep: definition.nextStep,
                homePractice: definition.homePractice,
                targetScore: definition.targetScore
            };
        });

        const completedSkills = skills.filter((skill) => skill.lessonsCompleted > 0);
        const strengths = completedSkills
            .filter((skill) => skill.status === 'strong')
            .sort((a, b) => b.score - a.score)
            .slice(0, 2)
            .map((skill) => `${skill.label}: ${skill.strength} (${skill.score}%).`);

        if (strengths.length === 0 && completedSkills.length > 0) {
            const bestSkill = [...completedSkills].sort((a, b) => b.score - a.score)[0];
            if (bestSkill) {
                strengths.push(`${bestSkill.label} đang là kỹ năng tốt nhất của bé với ${bestSkill.score}%.`);
            }
        }
        if (strengths.length === 0) {
            strengths.push('Chưa có đủ dữ liệu để xác định kỹ năng bé đang làm tốt.');
        }

        const improvements = skills
            .filter((skill) => skill.status !== 'strong')
            .sort((a, b) => a.score - b.score)
            .slice(0, 2)
            .map((skill) => skill.status === 'not_started'
                ? `${skill.label}: Bé chưa có lượt học hoàn thành; nên thử một bài ngắn trước.`
                : `${skill.label}: ${skill.improvement} Điểm hiện tại ${skill.score}%.`);

        if (improvements.length === 0) {
            improvements.push('Các kỹ năng đã có dữ liệu đều đang ở mức tốt; tiếp tục duy trì thói quen học đều nhé.');
        }

        const recommendations: string[] = skills
            .filter((skill) => skill.status !== 'strong')
            .sort((a, b) => a.score - b.score)
            .slice(0, 3)
            .map((skill) => skill.practiceTip);

        if (recommendations.length === 0) {
            recommendations.push('Tiếp tục duy trì các bài học ngắn và đều đặn để giữ vững kết quả của bé.');
        }

        const totalCompletedLessons = skills.reduce((total, skill) => total + skill.lessonsCompleted, 0);
        const weightedScore = totalCompletedLessons > 0
            ? Math.round(skills.reduce((total, skill) => total + (skill.score * skill.lessonsCompleted), 0) / totalCompletedLessons)
            : 0;
        const strongestSkill = completedSkills.length > 0
            ? [...completedSkills].sort((a, b) => b.score - a.score)[0]
            : undefined;
        const prioritySkill = skills
            .filter((skill) => skill.status !== 'strong')
            .sort((a, b) => {
                if (a.priority !== b.priority) return a.priority === 'high' ? -1 : 1;
                return a.score - b.score;
            })[0];
        const summaryMessage = totalCompletedLessons === 0
            ? 'Chưa có đủ dữ liệu; hãy bắt đầu bằng một bài ngắn ở mỗi kỹ năng.'
            : prioritySkill
                ? `Bé có nền tảng tốt ở ${strongestSkill?.label || 'một số kỹ năng'}, nhưng nên ưu tiên ${prioritySkill.label} trong các buổi học tới.`
                : `Bé đang duy trì tốt cả ${skills.length} kỹ năng; hãy tiếp tục học đều và tăng dần độ khó.`;

        // Kế hoạch luyện tập có cấu trúc để frontend hiển thị thành các bước hành động.
        // Vẫn giữ recommendations dạng chuỗi ở trên để các client cũ không bị ảnh hưởng.
        const practiceTemplates = {
            FLASHCARD: {
                shortTitle: 'Ôn từ theo chủ đề',
                frequency: 'Mỗi ngày, 5–10 phút',
                objective: 'Bé nhớ lại từ cũ và chủ động dùng từ trong câu ngắn.',
                steps: [
                    { durationMinutes: 2, title: 'Khởi động', detail: 'Chọn 5 thẻ từ bé đã học gần đây và xem nhanh mặt tranh.' },
                    { durationMinutes: 5, title: 'Gợi nhớ chủ động', detail: 'Che nghĩa tiếng Việt, để bé nói từ và đặt một câu ngắn.' },
                    { durationMinutes: 3, title: 'Củng cố', detail: 'Trộn lại 5 thẻ và kiểm tra lần cuối mà không nhắc trước.' }
                ],
                parentSupport: 'Hỏi “Con dùng từ này để nói câu gì?” và khen nỗ lực trước khi sửa lỗi.'
            },
            QUIZ: {
                shortTitle: 'Suy luận trước khi chọn',
                frequency: '3 buổi/tuần, 10 phút',
                objective: 'Bé hiểu yêu cầu và giải thích được lý do chọn đáp án.',
                steps: [
                    { durationMinutes: 2, title: 'Đọc yêu cầu', detail: 'Cho bé đọc hoặc nghe kỹ câu hỏi trước khi nhìn các lựa chọn.' },
                    { durationMinutes: 5, title: 'Nói lý do', detail: 'Bé chọn đáp án và nói ngắn gọn vì sao mình chọn đáp án đó.' },
                    { durationMinutes: 3, title: 'Sửa có mục tiêu', detail: 'Làm lại tối đa 3 câu sai và nhắc lại quy tắc đúng.' }
                ],
                parentSupport: 'Không đưa đáp án ngay; hãy hỏi “Con dựa vào từ nào trong câu hỏi?” để bé tự suy luận.'
            },
            SPEAKING: {
                shortTitle: 'Luyện âm theo từ yếu',
                frequency: '3 buổi/tuần, 10 phút',
                objective: 'Bé phát âm rõ hơn các từ đang có điểm thấp.',
                steps: [
                    { durationMinutes: 2, title: 'Nghe mẫu', detail: 'Nghe từ mẫu và chú ý âm đầu, âm cuối.' },
                    { durationMinutes: 5, title: 'Đọc chậm', detail: 'Đọc từ cần luyện chậm 2–3 lần, sau đó nói tự nhiên.' },
                    { durationMinutes: 3, title: 'Tự kiểm tra', detail: 'Ghi âm hoặc nói lại để so sánh với mẫu.' }
                ],
                parentSupport: 'Cho bé nghe mẫu trước, khuyến khích bé đọc lại và chỉ sửa một âm mỗi lần.'
            },
            GAME: {
                shortTitle: 'Phản xạ chính xác',
                frequency: '3 buổi/tuần, 10 phút',
                objective: 'Bé trả lời đúng, nói thành tiếng và chỉ tăng tốc sau khi đã chắc từ.',
                steps: [
                    { durationMinutes: 2, title: 'Làm quen', detail: 'Cho bé chơi một lượt chậm để hiểu yêu cầu và từ khóa.' },
                    { durationMinutes: 5, title: 'Nói trước khi chạm', detail: 'Bé nói đáp án thành tiếng rồi mới chọn hoặc chạm vào đáp án.' },
                    { durationMinutes: 3, title: 'Tăng nhịp', detail: 'Chơi lại một lượt nhanh hơn nhưng vẫn ưu tiên độ chính xác.' }
                ],
                parentSupport: 'Nhắc bé nói đáp án trước khi thao tác; chỉ khuyến khích tăng tốc khi bé đã trả lời chính xác.'
            }
        } as const;

        const statusLabels = {
            not_started: 'Bắt đầu tạo dữ liệu',
            improve: 'Cần củng cố',
            developing: 'Đang hình thành',
            strong: 'Duy trì tốt'
        } as const;
        const priorityLabels = {
            high: 'Ưu tiên cao',
            medium: 'Ưu tiên vừa',
            low: 'Duy trì & nâng cao'
        } as const;

        const prioritizedSkills = skills
            .filter((skill) => skill.status !== 'strong')
            .sort((a, b) => {
                if (a.priority !== b.priority) return a.priority === 'high' ? -1 : 1;
                return a.score - b.score;
            });
        const planSkills = (prioritizedSkills.length > 0
            ? prioritizedSkills
            : [...skills].sort((a, b) => b.score - a.score)
        ).slice(0, 2);

        const weakestPlannedSkill = planSkills[0];
        const configuredDailyGoal = Number(childRows?.[0]?.daily_goal_minutes) || 15;
        const baseSessionMinutes = totalCompletedLessons === 0
            ? 10
            : weakestPlannedSkill && weakestPlannedSkill.score < 70
                ? 20
                : weakestPlannedSkill && weakestPlannedSkill.score < 85
                    ? 15
                    : 10;
        const sessionMinutes = Math.max(10, Math.min(20, baseSessionMinutes, configuredDailyGoal));
        const recommendationBaseMinutes = Math.floor(sessionMinutes / Math.max(1, planSkills.length));
        const recommendationExtraMinutes = sessionMinutes % Math.max(1, planSkills.length);

        const practiceRecommendations = planSkills.map((skill, index) => {
            const template = practiceTemplates[skill.key as keyof typeof practiceTemplates] || practiceTemplates.FLASHCARD;
            const isMaintenance = skill.status === 'strong';
            const focusItems = focusItemsBySkill[skill.key] || [];
            const recommendationMinutes = recommendationBaseMinutes + (index < recommendationExtraMinutes ? 1 : 0);
            let allocatedMinutes = 0;
            const steps = template.steps.map((step, stepIndex) => {
                const isLastStep = stepIndex === template.steps.length - 1;
                const durationMinutes = isLastStep
                    ? Math.max(1, recommendationMinutes - allocatedMinutes)
                    : Math.max(1, Math.round((step.durationMinutes / 10) * recommendationMinutes));
                allocatedMinutes += durationMinutes;
                return { ...step, durationMinutes };
            });
            const actionVerb = skill.status === 'not_started'
                ? 'Bắt đầu'
                : isMaintenance
                    ? 'Duy trì'
                    : 'Củng cố';
            const rationale = skill.status === 'not_started'
                ? 'Chưa có bài hoàn thành ở kỹ năng này, nên bắt đầu bằng một phiên ngắn để tạo dữ liệu đánh giá.'
                : isMaintenance
                    ? `Điểm hiện tại ${skill.score}%; hãy duy trì nhịp học để giữ nền tảng ổn định.`
                    : `Điểm hiện tại ${skill.score}%, còn cách mục tiêu gần ${skill.targetScore}% là ${Math.max(0, skill.targetScore - skill.score)} điểm.`;
            const statusLabel = skill.status === 'not_started'
                ? statusLabels.not_started
                : skill.status === 'improve'
                    ? statusLabels.improve
                    : skill.status === 'developing'
                        ? statusLabels.developing
                        : statusLabels.strong;
            const priorityLabel = skill.priority === 'high'
                ? priorityLabels.high
                : skill.priority === 'medium'
                    ? priorityLabels.medium
                    : priorityLabels.low;

            return {
                key: skill.key,
                label: skill.label,
                title: `${actionVerb} · ${template.shortTitle}`,
                statusLabel,
                priorityLabel,
                score: skill.score,
                targetScore: skill.targetScore,
                lessonsCompleted: skill.lessonsCompleted,
                gapToTarget: Math.max(0, skill.targetScore - skill.score),
                durationMinutes: recommendationMinutes,
                frequency: template.frequency,
                objective: template.objective,
                rationale,
                steps,
                parentSupport: template.parentSupport,
                focusItems
            };
        });

        const primaryPlanSkill = prioritySkill || planSkills[0];
        const practicePlan = {
            title: 'Lộ trình luyện tập đề xuất',
            subtitle: primaryPlanSkill
                ? `Tập trung vào ${primaryPlanSkill.label} trong phiên học tiếp theo.`
                : 'Duy trì đều các kỹ năng để kết quả tiến bộ ổn định hơn.',
            totalMinutes: sessionMinutes,
            target: primaryPlanSkill
                ? `Mục tiêu gần: ${primaryPlanSkill.targetScore}% · ưu tiên một phiên ${sessionMinutes} phút có chủ đích.`
                : 'Mục tiêu: duy trì thói quen học đều và tăng dần độ khó.',
            note: 'Gợi ý được tạo từ điểm bài học, từ chưa hoặc ít ôn, bài Quiz điểm thấp, dữ liệu phát âm và mục tiêu hằng ngày của bé.',
            recommendations: practiceRecommendations
        };

        res.status(200).json({
            childId: Number(childId),
            skills,
            strengths,
            improvements,
            recommendations,
            practicePlan,
            summary: {
                averageScore: weightedScore,
                completedLessons: totalCompletedLessons,
                strongestSkill: strongestSkill?.label || null,
                prioritySkill: prioritySkill?.label || null,
                message: summaryMessage
            }
        });
    } catch (error) {
        console.error('Lỗi phân tích kỹ năng bé:', error);
        res.status(500).json({ message: 'Lỗi khi phân tích kỹ năng' });
    }
};
