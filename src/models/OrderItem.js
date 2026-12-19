const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const OrderItem = sequelize.define(
  'OrderItem',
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
    productId: {
      type: DataTypes.BIGINT,
      allowNull: true,
      field: 'product_id',
      get() {
        const value = this.getDataValue('productId');
        return value === null || value === undefined ? value : Number(value);
      },
    },
    name: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    price: {
      type: DataTypes.DOUBLE,
      allowNull: false,
    },
    quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    orderId: {
      type: DataTypes.BIGINT,
      allowNull: true,
      field: 'order_id',
      get() {
        const value = this.getDataValue('orderId');
        return value === null || value === undefined ? value : Number(value);
      },
    },
  },
  {
    tableName: 'order_item',
    timestamps: false,
  }
);

module.exports = OrderItem;
