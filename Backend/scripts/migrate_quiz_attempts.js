const mysql = require('mysql2/promise');
const path = require('path');

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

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
    await connection.query(`
      CREATE TABLE IF NOT EXISTS user_quiz_attempts (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        user_id INT NOT NULL,
        session_id VARCHAR(64) NOT NULL,
        attempt_index SMALLINT UNSIGNED NOT NULL,
        lesson_id INT NOT NULL,
        question_id INT NOT NULL,
        selected_answer_id INT NOT NULL,
        is_correct TINYINT(1) NOT NULL DEFAULT 0,
        answered_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_user_quiz_session_attempt (user_id, session_id, attempt_index),
        KEY idx_user_quiz_question (user_id, question_id, is_correct),
        KEY idx_user_quiz_lesson (user_id, lesson_id, answered_at),
        CONSTRAINT fk_user_quiz_attempt_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
        CONSTRAINT fk_user_quiz_attempt_lesson FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE CASCADE,
        CONSTRAINT fk_user_quiz_attempt_question FOREIGN KEY (question_id) REFERENCES questions (id) ON DELETE CASCADE,
        CONSTRAINT fk_user_quiz_attempt_answer FOREIGN KEY (selected_answer_id) REFERENCES answers (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await connection.commit();
    console.log('Quiz attempt history migration completed.');
  } catch (error) {
    await connection.rollback();
    console.error('Quiz attempt history migration failed:', error);
    process.exitCode = 1;
  } finally {
    await connection.end();
  }
}

migrate();
