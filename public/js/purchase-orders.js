document.addEventListener("DOMContentLoaded", () => {
  const lines = document.querySelector("#po-lines");
  const template = document.querySelector("#line-template");
  document.querySelector("#add-line")?.addEventListener("click", () => {
    if (lines && template) lines.append(template.content.cloneNode(true));
  });
  lines?.addEventListener("click", (event) => { if (event.target.matches(".remove-line") && lines.children.length > 1) event.target.closest(".po-line").remove(); });
});
