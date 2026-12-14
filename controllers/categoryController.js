const categoryModel = require("../models/category");

exports.getAllCategories = async (req, res) => {
  try {
    const categories = await categoryModel.getAllCategories();
    res.render("categories/index", { categories });
  } catch (error) {
    console.error("Error fetching categories: ", error);
    res.status(500).send("Server Error");
  }
};

exports.getCategory = async (req, res) => {
  try {
    const categoryId = req.params.id;

    const category = await categoryModel.getCategoryById(categoryId);

    if (!category) {
      return res.status(404).send("Category not found");
    }

    const items = await categoryModel.getCategoryItems(categoryId);

    res.render("categories/show", {
      category,
      items,
      error: req.query.error || null,
    });
  } catch (error) {
    console.error("Error fetching categories: ", error);
    res.status(500).send("Server Error");
  }
};

exports.getNewCategoryForm = (req, res) => {
  res.render("categories/new");
};

exports.createCategory = async (req, res) => {
  try {
    const { validationResult, matchedData } = require("express-validator");
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      return res.status(400).render("categories/new", {
        errors: errors.array(),
        formData: req.body,
      });
    }

    const categoryData = matchedData(req);

    await categoryModel.createCategory(categoryData);

    res.redirect("/categories");
  } catch (error) {
    if (error.code === "23505") {
      return res.status(400).render("categories/new", {
        errors: [{ msg: "This category already exists." }],
        formData: req.body,
      });
    }
    console.error("Error creating category:", error);
    res.status(500).send("Server Error");
  }
};

exports.getEditCategoryForm = async (req, res) => {
  try {
    const category = await categoryModel.getCategoryById(req.params.id);

    if (!category) {
      return res.status(404).send("Category not found");
    }

    res.render("categories/edit", { category });
  } catch (error) {
    console.error("Error loading category edit form:", error);
    res.status(500).send("Server Error");
  }
};

exports.updateCategory = async (req, res) => {
  try {
    const { validationResult, matchedData } = require("express-validator");
    const errors = validationResult(req);
    const categoryId = req.params.id;

    if (!errors.isEmpty()) {
      const category = await categoryModel.getCategoryById(categoryId);

      if (!category) {
        return res.status(404).send("Category not found");
      }

      return res.status(400).render("categories/edit", {
        category: { ...category, ...req.body },
        errors: errors.array(),
      });
    }

    const categoryData = matchedData(req);
    const updatedCategory = await categoryModel.updateCategory(
      categoryId,
      categoryData,
    );

    if (!updatedCategory) {
      return res.status(404).send("Category not found");
    }

    res.redirect(`/categories/${categoryId}`);
  } catch (error) {
    if (error.code === "23505") {
      const category = await categoryModel.getCategoryById(req.params.id);

      return res.status(400).render("categories/edit", {
        category: { ...category, ...req.body },
        errors: [{ msg: "This category name already exist." }],
      });
    }
    console.error("Error updating category", error);
    res.status(500).send("Server Error");
  }
};

exports.deleteCategory = async (req, res) => {
  try {
    const deletedCategory = await categoryModel.deleteCategory(req.params.id);

    if (!deletedCategory) {
      return res.status(404).send("Category not found");
    }

    res.redirect("/categories");
  } catch (error) {
    if (error.code === "23503" || error.code === "23001") {
      return res.redirect(
        `/categories/${req.params.id}?error=${encodeURIComponent(
          "Cannot delete this category because it still contains inventory items.",
        )}`,
      );
    }
    console.error("Error deleting category:", error);
    res.status(500).send("Server Error");
  }
};
