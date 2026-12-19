const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Order = sequelize.define(
  'Order',
  {
    id: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
      get() {
        const value = this.getDataValue('id');
        return value === null || value === undefined ? value : Number(value);
      },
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
      get() {
        const value = this.getDataValue('userId');
        return value === null || value === undefined ? value : Number(value);
      },
    },
  },
  {
    tableName: 'orders',
    timestamps: false,
  }
);

module.exports = Order;
