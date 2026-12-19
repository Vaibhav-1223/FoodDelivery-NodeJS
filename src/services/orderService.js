const { sequelize, Order, OrderItem, User } = require('../models');

async function placeOrder(email, request) {
  const items = request && Array.isArray(request.items) ? request.items : null;

  if (!items || items.length === 0) {
    const err = new Error('Order items are required');
    err.status = 400;
    throw err;
  }

  const user = await User.findOne({ where: { email } });
  if (!user) {
    const err = new Error('User not found');
    err.status = 404;
    throw err;
  }

  const normalizedItems = items.map((item) => {
    if (!item || typeof item !== 'object') {
      const err = new Error('Each order item must be an object');
      err.status = 400;
      throw err;
    }

    const price = Number(item.price);
    const quantity = Number(item.quantity);

    if (!Number.isFinite(price) || price < 0) {
      const err = new Error('Each order item must have a valid non-negative price');
      err.status = 400;
      throw err;
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
      const err = new Error('Each order item must have a positive integer quantity');
      err.status = 400;
      throw err;
    }

    return {
      productId: item.id,
      name: item.name,
      price,
      quantity,
    };
  });

  const totalAmount = normalizedItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const savedOrder = await sequelize.transaction(async (transaction) => {
    const order = await Order.create(
      {
        userId: user.id,
        createdAt: new Date(),
        totalAmount,
      },
      { transaction }
    );

    const orderItemsPayload = normalizedItems.map((item) => ({
      ...item,
      orderId: order.id,
    }));

    await OrderItem.bulkCreate(orderItemsPayload, { transaction });

    return Order.findByPk(order.id, {
      include: [
        { model: User, as: 'user' },
        { model: OrderItem, as: 'items' },
      ],
      transaction,
    });
  });

  return savedOrder;
}

module.exports = {
  placeOrder,
};
