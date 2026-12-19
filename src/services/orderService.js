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

  const totalAmount = items.reduce((sum, item) => {
    const price = Number(item.price) || 0;
    const quantity = Number(item.quantity) || 0;
    return sum + price * quantity;
  }, 0);

  const savedOrder = await sequelize.transaction(async (transaction) => {
    const order = await Order.create(
      {
        userId: user.id,
        createdAt: new Date(),
        totalAmount,
      },
      { transaction }
    );

    const orderItemsPayload = items.map((item) => ({
      productId: item.id,
      name: item.name,
      price: Number(item.price) || 0,
      quantity: Number(item.quantity) || 0,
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
