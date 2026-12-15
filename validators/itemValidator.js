const { body } = require("express-validator");
const categoryModel = require("../models/category");
const itemModel = require("../models/item");

const detailsRules = [
  body("sku")
    .trim()
    .toUpperCase()
    .notEmpty()
    .withMessage("SKU is required.")
    .isLength({ max: 64 })
    .matches(/^[A-Z0-9][A-Z0-9._-]*$/)
    .withMessage("Use letters, numbers, periods, underscores, and hyphens for the SKU.")
    .bail()
    .custom(async (sku, { req }) => {
      const existing = await itemModel.getItemBySku(sku);
      if (existing && String(existing.id) !== String(req.params.id)) {
        throw new Error("That SKU is already in use.");
      }
    }),
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Item name is required.")
    .isLength({ max: 150 })
    .withMessage("Item name cannot exceed 150 characters."),
  body("brand").optional({ checkFalsy: true }).trim().isLength({ max: 100 }).customSanitizer((value) => value || null),
  body("model").optional({ checkFalsy: true }).trim().isLength({ max: 100 }).customSanitizer((value) => value || null),
  body("description").optional({ checkFalsy: true }).trim().isLength({ max: 500 }).customSanitizer((value) => value || null),
  body("price")
    .notEmpty()
    .withMessage("Price is required.")
    .bail()
    .matches(/^\d{1,8}(\.\d{1,2})?$/)
    .withMessage("Price must be between 0 and 99,999,999.99 with at most two decimal places.")
    .toFloat(),
  body("unit")
    .trim()
    .notEmpty()
    .withMessage("A unit of measure is required.")
    .isLength({ max: 24 }),
  body("reorder_point")
    .notEmpty()
    .withMessage("Reorder point is required.")
    .bail()
    .matches(/^\d{1,9}(\.\d{1,3})?$/)
    .withMessage("Reorder point must be between 0 and 999,999,999.999 with up to three decimal places.")
    .toFloat(),
];

const categoryRule = body("category_id")
  .notEmpty()
  .withMessage("Please select a category.")
  .bail()
  .isInt({ min: 1, max: 2147483647 })
  .withMessage("Please select a valid category.")
  .bail()
  .toInt()
  .custom(async (categoryId) => {
    if (!(await categoryModel.getCategoryById(categoryId))) {
      throw new Error("Selected category doesn't exist.");
    }
  });

const quantityRule = body("quantity")
  .notEmpty()
  .withMessage("Opening stock is required.")
  .bail()
  .matches(/^\d{1,9}(\.\d{1,3})?$/)
  .withMessage("Opening stock must be a non-negative quantity with up to three decimal places.")
  .toFloat();

const createItemRules = [...detailsRules, quantityRule, categoryRule];
const updateItemRules = [...detailsRules, categoryRule];

module.exports = { createItemRules, updateItemRules };
