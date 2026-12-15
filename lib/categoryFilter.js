function resolveCategoryFilter(rawCategoryId, categories) {
  if (rawCategoryId === undefined || rawCategoryId === "") {
    return { categoryId: "", error: null };
  }

  const numericId = Number(rawCategoryId);
  const validFormat =
    typeof rawCategoryId === "string" &&
    /^\d+$/.test(rawCategoryId) &&
    Number.isSafeInteger(numericId) &&
    numericId <= 2147483647;
  const exists =
    validFormat && categories.some((category) => String(category.id) === rawCategoryId);

  return exists
    ? { categoryId: rawCategoryId, error: null }
    : {
        categoryId: "",
        error: "That category filter is invalid. Showing all categories instead.",
      };
}

module.exports = { resolveCategoryFilter };
