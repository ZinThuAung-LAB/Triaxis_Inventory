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
    const stockStatus = ["low", "out", "in"].includes(req.query.stock) ? req.query.stock : "";
    const rawPage =
      typeof req.query.page === "string" && /^\d+$/.test(req.query.page)
        ? Number(req.query.page)
        : 1;
    let page = Number.isSafeInteger(rawPage) ? Math.max(rawPage, 1) : 1;
    const limit = 10;

    const totalItems = await itemModel.getItemsCount(search, categoryId, stockStatus);
    const totalPages = Math.max(Math.ceil(totalItems / limit), 1);
    page = Math.min(page, totalPages);

    const items = await itemModel.getAllItems(
      search,
      categoryId,
      sort,
      page,
      limit,
      stockStatus,
    );

    res.render("items/index", {
      items,
      search,
      categories,
      selectedCategory: categoryId,
      sort,
      stockStatus,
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

    const [locations, movements] = await Promise.all([
      itemModel.getItemLocations(itemId),
      itemModel.getItemMovements(itemId),
    ]);
    res.render("items/show", { item, locations, movements, errors: [], movementForm: {}, success: res.locals.flash?.kind === "success" ? res.locals.flash.message : null });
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

    await itemModel.createItem(itemData, req.session.admin.id);

    res.redirect("/items");
  } catch (error) {
    if (error.code === "LOCATION_COUNT_IN_PROGRESS") {
      const categories = await categoryModel.getAllCategories();
      return res.status(409).render("items/new", { categories, errors: [{ msg: error.message }], formData: req.body });
    }
    if (error.code === "23505") {
      const categories = await categoryModel.getAllCategories();
      return res.status(400).render("items/new", {
        categories,
        errors: [{ msg: "That SKU is already in use." }],
        formData: req.body,
      });
    }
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
    if (error.code === "23505") {
      const item = await itemModel.getItemById(req.params.id);
      const categories = await categoryModel.getAllCategories();
      return res.status(400).render("items/edit", {
        item: { ...item, ...req.body },
        categories,
        errors: [{ msg: "That SKU is already in use." }],
      });
    }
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
    if (error.code === "COUNT_IN_PROGRESS") {
      const item = await itemModel.getItemById(req.params.id);
      if (!item) return res.status(404).send("Item not found");
      const [locations, movements] = await Promise.all([itemModel.getItemLocations(req.params.id), itemModel.getItemMovements(req.params.id)]);
      return res.status(409).render("items/show", { item, locations, movements, errors: [{ msg: error.message }], movementForm: {}, success: null });
    }
    console.error("Error deleting item", error);
    res.status(500).send("Server Error");
  }
};

exports.getArchivedItems = async (req, res, next) => {
  try { res.render("items/archived", { items: await itemModel.getArchivedItems() }); }
  catch (error) { next(error); }
};

exports.restoreItem = async (req, res, next) => {
  try { const restored = await itemModel.restoreItem(req.params.id); if (!restored) return res.status(404).render("errors/404"); res.redirect("/items/archived"); }
  catch (error) { if (error.code === "COUNT_IN_PROGRESS") return res.status(409).send(error.message); next(error); }
};

exports.createStockMovement = async (req, res) => {
  const itemId = req.params.id;
  const errors = validationResult(req);
  const renderForm = async (status, messages) => {
    const item = await itemModel.getItemById(itemId);
    if (!item) return res.status(404).send("Item not found");
    const [locations, movements] = await Promise.all([
      itemModel.getItemLocations(itemId),
      itemModel.getItemMovements(itemId),
    ]);
    return res.status(status).render("items/show", {
      item,
      locations,
      movements,
      errors: messages,
      movementForm: req.body,
      success: null,
    });
  };

  if (!errors.isEmpty()) return renderForm(400, errors.array());

  try {
    const movement = req.body.type === "transfer"
      ? await itemModel.createStockTransfer({
          itemId,
          fromLocationId: req.body.location_id,
          toLocationId: req.body.to_location_id,
          adminId: req.session.admin.id,
          quantity: Number(req.body.quantity),
          note: req.body.note,
        })
      : await itemModel.createStockMovement({
          itemId,
          locationId: req.body.location_id,
          adminId: req.session.admin.id,
          type: req.body.type,
          quantity: Number(req.body.quantity),
          note: req.body.note,
        });
    if (!movement) return res.status(404).send("Item not found");
    if (movement.noChange) {
      return renderForm(200, [{ msg: "The counted stock matches the location balance; no movement was recorded." }]);
    }
    if (req.body.type === "transfer") {
      const item = await itemModel.getItemById(itemId);
      req.session.flash = { kind: "success", message: `Transferred ${movement.quantity} ${item?.unit || "units"} from ${movement.fromLocationName} to ${movement.toLocationName}. Total on hand is unchanged.` };
    } else {
      req.session.flash = { kind: "success", message: "Stock movement recorded successfully." };
    }
    return res.redirect(`/items/${itemId}`);
  } catch (error) {
    if (["INSUFFICIENT_STOCK", "UNKNOWN_LOCATION", "INVALID_TRANSFER", "TRANSFER_BALANCE_UPDATE_FAILED", "LOCATION_COUNT_IN_PROGRESS"].includes(error.code)) {
      return renderForm(400, [{ msg: error.message }]);
    }
    console.error("Error recording stock movement:", error);
    return res.status(500).send("Server Error");
  }
};
