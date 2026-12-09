const { body } = require("express-validator");
const categoryModel = require("../models/category");

const createItemRules = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Item name is required.")
    .isLength({ max: 150 })
    .withMessage("Item name cannot exceed 150 characters."),

  body("brand")
    .trim()
    .notEmpty()
    .withMessage("Brand is required.")
    .isLength({ max: 100 })
    .withMessage("Brand name cannot exceed 100 characters."),

  body("model")
    .trim()
    .notEmpty()
    .withMessage("Model is required.")
    .isLength({ max: 100 })
    .withMessage("Model cannot exceed 100 characters."),

  body("description")
    .trim()
    .isLength({ max: 500 })
    .withMessage("Description cannot exceed 500 characters."),

  body("price")
    .notEmpty()
    .withMessage("Price is required.")
    .bail()
    .isFloat({ min: 0 })
    .withMessage("Price must be a non-negative number.")
    .toFloat(),

  body("quantity")
    .notEmpty()
    .withMessage("Quantity is required.")
    .bail()
    .isInt({ min: 0 })
    .withMessage("Quantity must be a non-negative whole number.")
    .toInt(),

  body("category_id")
    .notEmpty()
    .withMessage("Please select a category.")
    .bail()
    .isInt({ min: 1 })
    .withMessage("Please select a valid category.")
    .bail()
    .toInt()
    .custom(async (categroyId) => {
      const category = await categoryModel.getCategoryById(categroyId);

      if (!category) {
        throw new Error("Selected category doesn't exist.");
      }

      return true;
    }),
];

module.exports = {
  createItemRules,
};
