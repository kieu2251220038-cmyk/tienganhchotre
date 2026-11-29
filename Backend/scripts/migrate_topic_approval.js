require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mysql = require('mysql2/promise');

async function columnExists(connection, tableName, columnName) {
  const [rows] = await connection.query(
    `SELECT COUNT(*) AS count
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [tableName, columnName]
  );
  return Number(rows[0].count) > 0;
}

async function run() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'english_kids',
  });

  try {
    await connection.beginTransaction();

    if (!(await columnExists(connection, 'topics', 'approval_status'))) {
      await connection.query(
        "ALTER TABLE topics ADD COLUMN approval_status ENUM('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING' AFTER status"
      );
    }
    if (!(await columnExists(connection, 'topics', 'reviewed_by'))) {
      await connection.query('ALTER TABLE topics ADD COLUMN reviewed_by INT NULL AFTER approval_status');
    }
    if (!(await columnExists(connection, 'topics', 'review_notes'))) {
      await connection.query('ALTER TABLE topics ADD COLUMN review_notes TEXT NULL AFTER reviewed_by');
    }
    if (!(await columnExists(connection, 'topics', 'reviewed_at'))) {
      await connection.query('ALTER TABLE topics ADD COLUMN reviewed_at DATETIME NULL AFTER review_notes');
    }

    // Preserve the visibility of the existing published curriculum while making
    // all newly-created or draft topics wait for an explicit expert decision.
    await connection.query(
      `UPDATE topics
       SET approval_status = CASE
         WHEN status = 'PUBLISHED' THEN 'APPROVED'
         ELSE 'PENDING'
       END
       WHERE approval_status IS NULL OR approval_status = 'PENDING'`
    );

    await connection.commit();
    console.log('Topic approval migration completed.');
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    await connection.end();
  }
}

run().catch((error) => {
  console.error('Topic approval migration failed:', error.message);
  process.exitCode = 1;
});
