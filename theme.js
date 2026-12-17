// Light and dark themes. Follows the device until the user picks one, then remembers it.
// theme-init.js has already set data-theme on <html> before first paint.

const KEY = "theme";
const media = window.matchMedia("(prefers-color-scheme: dark)");
const root = document.documentElement;

function saved() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

function current() {
  return root.dataset.theme === "dark" ? "dark" : "light";
}

/** The button names the theme it switches to, so its label is never ambiguous. */
function paint(button) {
  const target = current() === "dark" ? "light" : "dark";
  button.dataset.target = target;
  button.querySelector(".theme-toggle__text").textContent = target === "dark" ? "Dark theme" : "Light theme";
  button.setAttribute("aria-label", `Switch to ${target} theme`);
}

export function initTheme(button) {
  paint(button);
  button.addEventListener("click", () => {
    const next = current() === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem(KEY, next); } catch { /* private mode: the theme still applies for this visit */ }
    paint(button);
  });
  // Until the user chooses, keep following the device as it changes.
  media.addEventListener("change", () => {
    const s = saved();
    if (s === "light" || s === "dark") return;
    root.dataset.theme = media.matches ? "dark" : "light";
    paint(button);
  });
}
