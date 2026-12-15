document.addEventListener("DOMContentLoaded", () => {
  const type = document.querySelector("#type");
  const source = document.querySelector("#location_id");
  const destinationField = document.querySelector("#destination-field");
  const destination = document.querySelector("#to_location_id");
  const quantity = document.querySelector("#movement-quantity");
  const guidance = document.querySelector("#movement-guidance");
  const submit = document.querySelector("#movement-submit");
  if (!type || !source || !destination || !quantity) return;

  const updateForm = () => {
    const isTransfer = type.value === "transfer";
    const isIssue = type.value === "issue";
    destinationField.hidden = !isTransfer;
    destination.required = isTransfer;
    for (const option of destination.options) {
      option.disabled = isTransfer && option.value !== "" && option.value === source.value;
    }
    if (destination.value === source.value) destination.value = "";

    quantity.min = type.value === "adjustment" ? "0" : "0.001";
    quantity.max = isTransfer || isIssue ? source.selectedOptions[0]?.dataset.balance || "0" : "999999999.999";
    quantity.step = "0.001";

    if (isTransfer) {
      guidance.textContent = "A transfer subtracts from the source and adds the same quantity to the destination. Total on hand stays the same.";
      submit.textContent = "Transfer stock";
    } else if (isIssue) {
      guidance.textContent = "An issue reduces stock at the selected location and lowers the overall on-hand total.";
      submit.textContent = "Record issue";
    } else if (type.value === "receipt") {
      guidance.textContent = "A receipt adds stock to the selected location and increases the overall on-hand total.";
      submit.textContent = "Receive stock";
    } else {
      guidance.textContent = "Enter the counted on-hand quantity for the selected location. The difference is recorded.";
      submit.textContent = "Save count correction";
    }
  };

  type.addEventListener("change", updateForm);
  source.addEventListener("change", updateForm);
  updateForm();
});
