const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Order = sequelize.define(
  'Order',
  {
    id: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
    },
    totalAmount: {
      type: DataTypes.DOUBLE,
      allowNull: false,
      field: 'total_amount',
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'created_at',
    },
    userId: {
      type: DataTypes.BIGINT,
      allowNull: true,
      field: 'user_id',
    },
  },
  {
    tableName: 'orders',
    timestamps: false,
  }
);

module.exports = Order;
