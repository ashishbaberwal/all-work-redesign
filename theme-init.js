// Runs in <head> before first paint, so the page never flashes the wrong theme.
// Sets data-theme from the saved choice, else from the device. theme.js keeps it in sync.
(function () {
  let theme = null;
  try {
    theme = localStorage.getItem("theme");
  } catch (e) {
    /* storage blocked: follow the device */
  }
  if (theme !== "light" && theme !== "dark") {
    theme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  document.documentElement.dataset.theme = theme;
})();
