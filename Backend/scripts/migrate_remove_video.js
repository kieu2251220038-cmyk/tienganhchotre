const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mysql = require('mysql2/promise');

async function migrate() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'kids_english_db'
  });

  try {
    const [[lessonCount]] = await connection.query(
      "SELECT COUNT(*) AS count FROM lessons WHERE lesson_type = 'VIDEO'"
    );
    const [[mediaCount]] = await connection.query(
      "SELECT COUNT(*) AS count FROM media_assets WHERE media_type = 'VIDEO'"
    );

    if (Number(lessonCount.count) > 0 || Number(mediaCount.count) > 0) {
      console.log('Video legacy data still exists; enum compatibility is preserved and API filters remain active.');
      return;
    }

    await connection.beginTransaction();
    await connection.query(
      "ALTER TABLE lessons MODIFY COLUMN lesson_type ENUM('FLASHCARD','SPEAKING','QUIZ','GAME') NOT NULL"
    );
    await connection.query(
      "ALTER TABLE media_assets MODIFY COLUMN media_type ENUM('IMAGE','AUDIO') DEFAULT NULL"
    );
    await connection.commit();
    console.log('Video lesson and media enum values removed.');
  } catch (error) {
    try {
      await connection.rollback();
    } catch {
      // Ignore rollback errors while preserving the original migration error.
    }
    throw error;
  } finally {
    await connection.end();
  }
}

migrate().catch((error) => {
  console.error('Video removal migration failed:', error.message);
  process.exitCode = 1;
});
