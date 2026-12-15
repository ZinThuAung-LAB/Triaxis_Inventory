const itemModel = require("../models/item");
const categoryModel = require("../models/category");
const { validationResult, matchedData } = require("express-validator");
const { resolveCategoryFilter } = require("../lib/categoryFilter");

exports.getAllItems = async (req, res) => {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search.slice(0, 200) : "";
    const categories = await categoryModel.getAllCategories();
    const { categoryId, error: filterError } = resolveCategoryFilter(
      req.query.category,
      categories,
    );
    const sort = typeof req.query.sort === "string" ? req.query.sort : "name";
    const rawPage =
      typeof req.query.page === "string" && /^\d+$/.test(req.query.page)
        ? Number(req.query.page)
        : 1;
    let page = Number.isSafeInteger(rawPage) ? Math.max(rawPage, 1) : 1;
    const limit = 10;

    const totalItems = await itemModel.getItemsCount(search, categoryId);
    const totalPages = Math.max(Math.ceil(totalItems / limit), 1);
    page = Math.min(page, totalPages);

    const items = await itemModel.getAllItems(
      search,
      categoryId,
      sort,
      page,
      limit,
    );

    res.render("items/index", {
      items,
      search,
      categories,
      selectedCategory: categoryId,
      sort,
      page,
      totalPages,
      totalItems,
      filterError,
    });
  } catch (error) {
    console.error("Error fetching items:", error);
    res.status(500).send("Server Error");
  }
};

exports.getItem = async (req, res) => {
  try {
    const itemId = req.params.id;
    const item = await itemModel.getItemById(itemId);

    if (!item) {
      return res.status(404).send("Item not found");
    }

    res.render("items/show", { item });
  } catch (error) {
    console.error("Error fetching items:", error);
    res.status(500).send("Server Error");
  }
};

exports.getNewItemForm = async (req, res) => {
  try {
    const categories = await categoryModel.getAllCategories();
    res.render("items/new", { categories });
  } catch (error) {
    console.error("Error loading new item form:", error);
    res.status(500).send("Server Error");
  }
};

exports.createItem = async (req, res) => {
  try {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      const categories = await categoryModel.getAllCategories();

      return res.status(400).render("items/new", {
        categories,
        errors: errors.array(),
        formData: req.body,
      });
    }

    const itemData = matchedData(req);

    await itemModel.createItem(itemData);

    res.redirect("/items");
  } catch (error) {
    console.error("Error creating item:", error);
    res.status(500).send("Server Error");
  }
};

exports.getEditItemForm = async (req, res) => {
  try {
    const itemId = req.params.id;

    const item = await itemModel.getItemById(itemId);

    if (!item) {
      return res.status(404).send("Item not found");
    }

    const categories = await categoryModel.getAllCategories();

    res.render("items/edit", {
      item,
      categories,
    });
  } catch (error) {
    console.error("Error loading edit form", error);
    res.status(500).send("Server Error");
  }
};

exports.updateItem = async (req, res) => {
  try {
    const errors = validationResult(req);
    const itemId = req.params.id;

    if (!errors.isEmpty()) {
      const item = await itemModel.getItemById(itemId);
      const categories = await categoryModel.getAllCategories();

      if (!item) {
        return res.status(404).send("Item not found");
      }

      return res.status(400).render("items/edit", {
        item: { ...item, ...req.body },
        categories,
        errors: errors.array(),
      });
    }

    const itemData = matchedData(req);
    const updatedItem = await itemModel.updateItem(itemId, itemData);

    if (!updatedItem) {
      return res.status(404).send("Item not found");
    }
    res.redirect(`/items/${itemId}`);
  } catch (error) {
    console.error("Error updating item:", error);
    res.status(500).send("Server Error");
  }
};

exports.deleteItem = async (req, res) => {
  try {
    const itemId = req.params.id;
    const deletedItem = await itemModel.deleteItem(itemId);

    if (!deletedItem) {
      return res.status(404).send("Item not found");
    }

    res.redirect("/items");
  } catch (error) {
    console.error("Error deleting item", error);
    res.status(500).send("Server Error");
  }
};
