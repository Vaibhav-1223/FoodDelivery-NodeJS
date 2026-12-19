require('dotenv').config();

const app = require('./app');
const { sequelize } = require('./models');

const PORT = Number(process.env.PORT) || 8080;

async function startServer() {
  if (!process.env.JWT_SECRET) {
    console.error('Error: JWT_SECRET environment variable is required.');
    process.exit(1);
  }

  try {
    await sequelize.authenticate();
    console.log('Connected to PostgreSQL successfully.');
    console.log('Automatic schema alteration is disabled. Run "npm run migrate" to apply schema migrations safely.');

    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { startServer };
