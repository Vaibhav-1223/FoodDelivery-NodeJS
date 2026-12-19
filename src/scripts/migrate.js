require('dotenv').config();

const { sequelize } = require('../models');
const { runMigrations } = require('../config/migrator');

async function main() {
  try {
    await sequelize.authenticate();
    console.log('Connected to PostgreSQL successfully.');

    const applied = await runMigrations(sequelize);
    if (applied.length === 0) {
      console.log('Database schema is already up to date.');
    } else {
      console.log('Applied migrations:', applied.join(', '));
    }
  } catch (err) {
    console.error('Migration failed:', err);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

main();
