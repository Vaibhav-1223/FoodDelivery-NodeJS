const productService = require('../services/productService');

async function getProducts(req, res, next) {
  try {
    const products = await productService.getPizza();
    return res.status(200).json(products);
  } catch (err) {
    return next(err);
  }
}

async function addProduct(req, res, next) {
  try {
    const created = await productService.addPizza(req.body || {});
    return res.status(201).json(created);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getProducts,
  addProduct,
};
