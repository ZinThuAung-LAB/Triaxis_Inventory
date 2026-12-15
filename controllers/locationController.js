const locationModel = require("../models/location");
const { validationResult, matchedData } = require("express-validator");

exports.getAllLocations = async (req, res) => {
  try {
    const locations = await locationModel.getAllLocations();
    res.render("locations/index", { locations, errors: [], formData: {} });
  } catch (error) {
    console.error("Error loading locations:", error);
    res.status(500).send("Server Error");
  }
};

exports.getLocationInventory = async (req, res, next) => {
  try {
    const location = await locationModel.getLocationInventory(req.params.id);
    if (!location) return res.status(404).render("errors/404");
    res.render("locations/show", { location });
  } catch (error) { next(error); }
};

exports.createLocation = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const locations = await locationModel.getAllLocations();
    return res.status(400).render("locations/index", {
      locations,
      errors: errors.array(),
      formData: req.body,
    });
  }

  try {
    await locationModel.createLocation(matchedData(req));
    res.redirect("/locations");
  } catch (error) {
    if (error.code === "23505") {
      const locations = await locationModel.getAllLocations();
      return res.status(400).render("locations/index", {
        locations,
        errors: [{ msg: "A location with that name already exists." }],
        formData: req.body,
      });
    }
    console.error("Error creating location:", error);
    res.status(500).send("Server Error");
  }
};
