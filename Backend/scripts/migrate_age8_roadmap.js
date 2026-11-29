// Reuse the idempotent curriculum seed while limiting writes to age 8.
process.env.CURRICULUM_AGES = '8';
require('./seed_full_curriculum');
