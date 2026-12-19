const { Sequelize } = require('sequelize');

/**
 * Builds a Sequelize PostgreSQL instance.
 * Accepts standard `DATABASE_URL` / `DB_URL` (`postgresql://...`) as well as
 * Spring Boot's JDBC format (`jdbc:postgresql://host:port/db`) combined with
 * `DB_USERNAME` and `DB_PASSWORD`.
 */
function createSequelizeInstance() {
  const rawUrl = process.env.DATABASE_URL || process.env.DB_URL || '';
  const username = process.env.DB_USERNAME;
  const password = process.env.DB_PASSWORD;
  const explicitSsl = String(process.env.DB_SSL || '').toLowerCase() === 'true';
  let urlRequiresSsl = false;

  if (rawUrl) {
    try {
      const normalized = rawUrl.replace(/^jdbc:/i, '');
      const checkUrl = new URL(normalized);
      const sslMode = (checkUrl.searchParams.get('sslmode') || '').toLowerCase();
      urlRequiresSsl = ['require', 'verify-ca', 'verify-full'].includes(sslMode);
    } catch {
      // Leave parsing errors to be reported clearly below
    }
  }

  const useSsl = explicitSsl || urlRequiresSsl;

  const commonOptions = {
    dialect: 'postgres',
    logging: process.env.NODE_ENV === 'production' ? false : console.log,
    dialectOptions: useSsl
      ? {
          ssl: {
            require: true,
            rejectUnauthorized: false,
          },
        }
      : {},
  };

  if (rawUrl) {
    const normalizedUrl = rawUrl.replace(/^jdbc:/i, '');
    const parsed = new URL(normalizedUrl);

    const dbName = parsed.pathname.replace(/^\//, '');
    const dbHost = parsed.hostname;
    const dbPort = parsed.port ? Number(parsed.port) : 5432;
    const dbUser = username || decodeURIComponent(parsed.username || '');
    const dbPassword =
      password !== undefined && password !== ''
        ? password
        : decodeURIComponent(parsed.password || '');

    return new Sequelize(dbName, dbUser, dbPassword, {
      ...commonOptions,
      host: dbHost,
      port: dbPort,
    });
  }

  return new Sequelize(
    process.env.DB_NAME || 'postgres',
    username || 'postgres',
    password || '',
    {
      ...commonOptions,
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 5432,
    }
  );
}

const sequelize = createSequelizeInstance();

module.exports = { sequelize };
