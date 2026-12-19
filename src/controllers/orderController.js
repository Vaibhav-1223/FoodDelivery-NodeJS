const orderService = require('../services/orderService');

async function checkout(req, res, next) {
  try {
    const savedOrder = await orderService.placeOrder(req.user.email, req.body || {});
    return res.status(200).json(savedOrder);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  checkout,
};
