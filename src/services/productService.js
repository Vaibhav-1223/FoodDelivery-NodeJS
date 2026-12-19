const { Product } = require('../models');

async function getPizza() {
  return Product.findAll();
}

async function addPizza(productData) {
  const {
    name,
    category,
    description,
    imageUrl,
    price,
    rating,
    isVeg,
    available,
  } = productData;

  return Product.create({
    name,
    category,
    description,
    imageUrl,
    price,
    rating,
    isVeg,
    available,
  });
}

module.exports = {
  getPizza,
  addPizza,
};
