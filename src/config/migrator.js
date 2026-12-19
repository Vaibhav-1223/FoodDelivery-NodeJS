const initialSchema = require('../migrations/001-initial-schema');

const MIGRATIONS = [initialSchema];

async function ensureMigrationsTable(sequelize) {
  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

async function getAppliedMigrationIds(sequelize) {
  const [rows] = await sequelize.query('SELECT id FROM schema_migrations ORDER BY id ASC;');
  return new Set(rows.map((row) => row.id));
}

async function runMigrations(sequelize, migrations = MIGRATIONS) {
  await ensureMigrationsTable(sequelize);
  const appliedIds = await getAppliedMigrationIds(sequelize);
  const newlyApplied = [];

  for (const migration of migrations) {
    if (appliedIds.has(migration.id)) {
      continue;
    }

    await sequelize.transaction(async (transaction) => {
      await migration.up(sequelize, transaction);
      await sequelize.query(
        'INSERT INTO schema_migrations (id) VALUES (:id);',
        { replacements: { id: migration.id }, transaction }
      );
    });

    newlyApplied.push(migration.id);
  }

  return newlyApplied;
}

module.exports = {
  MIGRATIONS,
  ensureMigrationsTable,
  getAppliedMigrationIds,
  runMigrations,
};
