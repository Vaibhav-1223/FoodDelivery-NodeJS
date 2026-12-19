/**
 * Safe, idempotent initial schema migration matching the original Spring Boot
 * Hibernate table and column definitions.
 *
 * Uses CREATE TABLE IF NOT EXISTS so existing tables and data are preserved.
 */
module.exports = {
  id: '001-initial-schema',
  async up(sequelize, transaction) {
    await sequelize.query(
      `
      CREATE TABLE IF NOT EXISTS users (
        id BIGSERIAL PRIMARY KEY,
        email VARCHAR(255) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(255) NOT NULL DEFAULT 'ROLE_USER'
      );
      `,
      { transaction }
    );

    await sequelize.query(
      `
      CREATE TABLE IF NOT EXISTS product (
        id BIGSERIAL PRIMARY KEY,
        name VARCHAR(255),
        category VARCHAR(255),
        description VARCHAR(255),
        image_url VARCHAR(255),
        price INTEGER,
        rating DOUBLE PRECISION,
        is_veg BOOLEAN,
        available BOOLEAN DEFAULT TRUE
      );
      `,
      { transaction }
    );

    await sequelize.query(
      `
      CREATE TABLE IF NOT EXISTS orders (
        id BIGSERIAL PRIMARY KEY,
        total_amount DOUBLE PRECISION NOT NULL,
        created_at TIMESTAMP,
        user_id BIGINT REFERENCES users(id)
      );
      `,
      { transaction }
    );

    await sequelize.query(
      `
      CREATE TABLE IF NOT EXISTS order_item (
        id BIGSERIAL PRIMARY KEY,
        product_id BIGINT,
        name VARCHAR(255),
        price DOUBLE PRECISION NOT NULL,
        quantity INTEGER NOT NULL,
        order_id BIGINT REFERENCES orders(id) ON DELETE CASCADE
      );
      `,
      { transaction }
    );
  },
};
