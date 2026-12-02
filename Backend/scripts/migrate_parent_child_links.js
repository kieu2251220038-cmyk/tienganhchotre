const mysql = require('mysql2/promise');

async function migrate() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'kids_english_db'
  });

  try {
    const [tables] = await connection.query("SHOW TABLES LIKE 'parent_children'");
    if (tables.length === 0) {
      throw new Error('Table parent_children does not exist. Run the base database migration first.');
    }

    const [duplicateChildLinks] = await connection.query(`
      SELECT child_id, COUNT(*) AS link_count
      FROM parent_children
      GROUP BY child_id
      HAVING COUNT(*) > 1
      ORDER BY link_count DESC, child_id ASC
    `);
    if (duplicateChildLinks.length > 0) {
      throw new Error('Cannot add one-parent-per-child constraint while duplicate child relationships exist.');
    }

    const [indexes] = await connection.query('SHOW INDEX FROM parent_children');
    const hasUniqueChildLink = indexes.some(index => (
      index.Key_name === 'unique_child_link'
      && Number(index.Non_unique) === 0
      && Number(index.Seq_in_index) === 1
      && index.Column_name === 'child_id'
    ));

    if (!hasUniqueChildLink) {
      await connection.query('ALTER TABLE parent_children ADD UNIQUE KEY unique_child_link (child_id)');
      console.log('Added unique_child_link: each child can be linked to only one parent.');
    } else {
      console.log('unique_child_link already exists.');
    }
  } finally {
    await connection.end();
  }
}

migrate().catch((error) => {
  console.error(`Parent-child link migration failed: ${error.message}`);
  process.exitCode = 1;
});
