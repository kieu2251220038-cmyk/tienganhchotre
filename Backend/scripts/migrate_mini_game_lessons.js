require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mysql = require('mysql2/promise');

async function run() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'english_kids',
  });

  let created = 0;
  let linked = 0;

  try {
    await connection.beginTransaction();
    const [games] = await connection.query(
      `SELECT mg.id, mg.name, mg.topic_id
       FROM mini_games mg
       ORDER BY mg.topic_id, mg.id
       FOR UPDATE`
    );

    for (const game of games) {
      const [existing] = await connection.query(
        'SELECT id FROM lessons WHERE mini_game_id = ? LIMIT 1 FOR UPDATE',
        [game.id]
      );

      if (existing.length > 0) {
        continue;
      }

      // Reuse an orphan GAME lesson in the same topic when possible. This
      // keeps the migration idempotent and avoids creating duplicate lessons.
      const [orphanLessons] = await connection.query(
        `SELECT id
         FROM lessons
         WHERE topic_id = ? AND lesson_type = 'GAME' AND mini_game_id IS NULL
         ORDER BY sort_order, id
         LIMIT 1
         FOR UPDATE`,
        [game.topic_id]
      );

      if (orphanLessons.length > 0) {
        await connection.query(
          `UPDATE lessons
           SET mini_game_id = ?, title = ?, lesson_type = 'GAME',
               status = 'DRAFT', approval_status = 'PENDING',
               reviewed_by = NULL, review_notes = NULL, reviewed_at = NULL
           WHERE id = ?`,
          [game.id, game.name, orphanLessons[0].id]
        );
        linked += 1;
        continue;
      }

      const [sortRows] = await connection.query(
        'SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_sort_order FROM lessons WHERE topic_id = ?',
        [game.topic_id]
      );
      const nextSortOrder = Number(sortRows[0].next_sort_order || 0);

      await connection.query(
        `INSERT INTO lessons
          (topic_id, mini_game_id, title, lesson_type, difficulty, sort_order,
           status, approval_status)
         VALUES (?, ?, ?, 'GAME', 'EASY', ?, 'DRAFT', 'PENDING')`,
        [game.topic_id, game.id, game.name, nextSortOrder]
      );
      created += 1;
    }

    await connection.commit();
    console.log(`Mini-game lesson migration completed. Linked: ${linked}, created: ${created}.`);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    await connection.end();
  }
}

run().catch((error) => {
  console.error('Mini-game lesson migration failed:', error.message);
  process.exitCode = 1;
});
