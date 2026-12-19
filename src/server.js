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

    // Equivalent to spring.jpa.hibernate.ddl-auto=update
    await sequelize.sync({ alter: true });
    console.log('Database schema synchronized.');

    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

startServer();
