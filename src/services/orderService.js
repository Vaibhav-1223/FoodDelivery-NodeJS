const { sequelize, Order, OrderItem, Product, User } = require('../models');

async function placeOrder(email, request) {
  const items = request && Array.isArray(request.items) ? request.items : null;

  if (!items || items.length === 0) {
    const err = new Error('Order items are required');
    err.status = 400;
    throw err;
  }

  const normalizedRequests = items.map((item) => {
    if (!item || typeof item !== 'object') {
      const err = new Error('Each order item must be an object');
      err.status = 400;
      throw err;
    }

    const productId = Number(item.id);
    const quantity = Number(item.quantity);

    if (!Number.isInteger(productId) || productId <= 0) {
      const err = new Error('Each order item must have a valid positive integer id');
      err.status = 400;
      throw err;
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
      const err = new Error('Each order item must have a positive integer quantity');
      err.status = 400;
      throw err;
    }

    return { productId, quantity };
  });

  const user = await User.findOne({ where: { email } });
  if (!user) {
    const err = new Error('User not found');
    err.status = 404;
    throw err;
  }

  const uniqueProductIds = [...new Set(normalizedRequests.map((item) => item.productId))];

  const savedOrder = await sequelize.transaction(async (transaction) => {
    const dbProducts = await Product.findAll({
      where: { id: uniqueProductIds },
      transaction,
    });

    const productMap = new Map(dbProducts.map((product) => [Number(product.id), product]));

    const orderItemsData = normalizedRequests.map(({ productId, quantity }) => {
      const product = productMap.get(productId);

      if (!product) {
        const err = new Error(`Product not found: ${productId}`);
        err.status = 404;
        throw err;
      }

      if (product.available === false) {
        const err = new Error(`Product is currently unavailable: ${product.name}`);
        err.status = 400;
        throw err;
      }

      const unitPrice = product.price === null || product.price === undefined
        ? NaN
        : Number(product.price);

      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        const err = new Error(`Product has an invalid price in catalog: ${product.name}`);
        err.status = 400;
        throw err;
      }

      return {
        productId: Number(product.id),
        name: product.name,
        price: unitPrice,
        quantity,
      };
    });

    const rawTotal = orderItemsData.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );
    const totalAmount = Number(rawTotal.toFixed(2));

    const order = await Order.create(
      {
        userId: user.id,
        createdAt: new Date(),
        totalAmount,
      },
      { transaction }
    );

    const orderItemsPayload = orderItemsData.map((item) => ({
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
