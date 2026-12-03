const path = require('node:path');
const { spawnSync } = require('node:child_process');
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const config = {
  host: process.env.DB_HOST || 'db',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'kids_english_db',
  connectTimeout: 5000
};

async function connectWithRetry() {
  let lastError;
  for (let attempt = 1; attempt <= 30; attempt += 1) {
    try {
      return await mysql.createConnection(config);
    } catch (error) {
      lastError = error;
      console.log(`Waiting for MySQL (${attempt}/30)...`);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
  throw lastError;
}

async function main() {
  const connection = await connectWithRetry();
  try {
    let markerRows;
    try {
      [markerRows] = await connection.query(
        'SELECT seeded_at FROM _docker_bootstrap WHERE id = 1 LIMIT 1'
      );
    } catch (error) {
      if (error.code === 'ER_NO_SUCH_TABLE') {
        // A pre-existing host database does not contain Docker's private
        // marker table. Preserve it exactly and let the application use it.
        console.log('Existing host database detected. Skipping Docker seed.');
        return;
      }
      throw error;
    }

    if (markerRows.length > 0) {
      console.log('Database bootstrap already completed.');
      return;
    }

    const [[courseCount]] = await connection.query(
      'SELECT COUNT(*) AS count FROM courses'
    );
    const [[userCount]] = await connection.query(
      'SELECT COUNT(*) AS count FROM users'
    );

    // A fresh Docker volume has schema but no application rows. Seed the
    // existing idempotent curriculum script once; never reseed a live DB on
    // every container restart.
    if (Number(courseCount.count) === 0 && Number(userCount.count) === 0) {
      console.log('Fresh database detected. Seeding the existing curriculum...');
      const result = spawnSync(
        process.execPath,
        [path.join(__dirname, 'seed_full_curriculum.js')],
        { stdio: 'inherit', env: process.env }
      );
      if (result.error) throw result.error;
      if (result.status !== 0) {
        throw new Error(`Curriculum seed exited with code ${result.status}`);
      }
    } else {
      console.log('Existing database detected. Preserving current application data.');
    }

    await connection.query(
      'INSERT INTO _docker_bootstrap (id, seeded_at) VALUES (1, NOW())'
    );
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error('Database bootstrap failed:', error);
  process.exitCode = 1;
});
