const mysql = require('mysql2/promise');
const path = require('path');

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const numberVocabulary = [
  ['Six', 'Sáu', '/sɪks/'],
  ['Seven', 'Bảy', '/ˈsevən/'],
  ['Eight', 'Tám', '/eɪt/'],
  ['Nine', 'Chín', '/naɪn/'],
  ['Ten', 'Mười', '/ten/']
];

async function migrate() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'kids_english_db'
  });

  try {
    await connection.beginTransaction();

    const [courses] = await connection.query(
      'SELECT id FROM courses WHERE age_group = ? AND status = "PUBLISHED" ORDER BY id LIMIT 1',
      ['7']
    );
    if (!courses.length) throw new Error('Không tìm thấy khóa học tuổi 7.');

    await connection.query(
      'UPDATE courses SET title = ?, description = ? WHERE id = ?',
      [
        'Bậc 5: Bé 7 tuổi - Số đếm 6-10, giao thông và học tập',
        'Học số đếm 6-10, phương tiện giao thông và đồ dùng học tập.',
        courses[0].id
      ]
    );

    const [topics] = await connection.query(
      'SELECT id, name FROM topics WHERE course_id = ? AND sort_order = 1 LIMIT 1',
      [courses[0].id]
    );
    if (!topics.length) throw new Error('Không tìm thấy chủ đề số của tuổi 7.');

    const topicId = topics[0].id;
    await connection.query(
      'UPDATE topics SET name = ?, description = ?, status = "PUBLISHED" WHERE id = ?',
      ['Numbers 6-10', 'Luyện nhận biết và đọc số đếm từ 6 đến 10.', topicId]
    );

    for (const [word, meaning, phonetic] of numberVocabulary) {
      const [rows] = await connection.query(
        'SELECT id FROM vocabularies WHERE topic_id = ? AND word = ? LIMIT 1',
        [topicId, word]
      );
      if (rows.length) {
        await connection.query(
          'UPDATE vocabularies SET meaning_vi = ?, phonetic = ? WHERE id = ?',
          [meaning, phonetic, rows[0].id]
        );
      } else {
        await connection.query(
          'INSERT INTO vocabularies (topic_id, word, meaning_vi, phonetic) VALUES (?, ?, ?, ?)',
          [topicId, word, meaning, phonetic]
        );
      }
    }

    await connection.query(
      'DELETE FROM vocabularies WHERE topic_id = ? AND word NOT IN (?, ?, ?, ?, ?)',
      [topicId, ...numberVocabulary.map(([word]) => word)]
    );

    // Keep the existing lesson IDs/progress and only refresh their age-7 number labels.
    await connection.query(
      `UPDATE lessons
       SET title = CONCAT(SUBSTRING_INDEX(title, ':', 1), ': Numbers 6-10'),
           learning_outcomes = 'Bé 7 tuổi luyện tập Numbers 6-10.'
       WHERE topic_id = ?`,
      [topicId]
    );
    await connection.query(
      `UPDATE mini_games
       SET name = CONCAT(SUBSTRING_INDEX(name, ':', 1), ': Numbers 6-10')
       WHERE topic_id = ?`,
      [topicId]
    );

    const [quizLessons] = await connection.query(
      'SELECT id FROM lessons WHERE topic_id = ? AND lesson_type = "QUIZ" LIMIT 1',
      [topicId]
    );
    if (quizLessons.length) {
      const quizLessonId = quizLessons[0].id;
      const [oldQuestions] = await connection.query(
        'SELECT id FROM questions WHERE lesson_id = ?',
        [quizLessonId]
      );
      if (oldQuestions.length) {
        const placeholders = oldQuestions.map(() => '?').join(', ');
        const questionIds = oldQuestions.map((question) => question.id);
        await connection.query(`DELETE FROM answers WHERE question_id IN (${placeholders})`, questionIds);
        await connection.query(`DELETE FROM questions WHERE id IN (${placeholders})`, questionIds);
      }

      const [vocabularies] = await connection.query(
        'SELECT word, image_id FROM vocabularies WHERE topic_id = ? ORDER BY id ASC',
        [topicId]
      );
      for (let index = 0; index < vocabularies.length; index += 1) {
        const target = vocabularies[index];
        const [question] = await connection.query(
          `INSERT INTO questions (lesson_id, question_type, question_text, media_id, points)
           VALUES (?, 'MULTIPLE_CHOICE', 'Which number is this?', ?, 10)`,
          [quizLessonId, target.image_id || null]
        );
        const options = [target.word, ...vocabularies.filter((item) => item.word !== target.word).slice(0, 3).map((item) => item.word)];
        for (let optionIndex = 0; optionIndex < options.length; optionIndex += 1) {
          await connection.query(
            'INSERT INTO answers (question_id, answer_text, is_correct) VALUES (?, ?, ?)',
            [question.insertId, options[optionIndex], optionIndex === 0 ? 1 : 0]
          );
        }
      }
    }

    await connection.commit();
    console.log('Đã cập nhật tuổi 7 học Numbers 6-10 và đồng bộ quiz qua Backend API.');
  } catch (error) {
    await connection.rollback();
    console.error('Age 7 numbers migration failed:', error);
    process.exitCode = 1;
  } finally {
    await connection.end();
  }
}

migrate();
