// Light and dark themes. Follows the device until the user picks one, then remembers it.

const KEY = "theme";
const media = window.matchMedia("(prefers-color-scheme: dark)");

function saved() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

/** The theme on screen: the one applied to <html> (even if saving failed), else saved, else device. */
export function currentTheme() {
  const applied = document.documentElement.dataset.theme;
  if (applied === "light" || applied === "dark") return applied;
  const s = saved();
  if (s === "light" || s === "dark") return s;
  return media.matches ? "dark" : "light";
}

/** The button names the theme it switches to, so its label is never ambiguous. */
function paint(button) {
  const target = currentTheme() === "dark" ? "light" : "dark";
  button.dataset.target = target;
  button.querySelector(".theme-toggle__text").textContent = target === "dark" ? "Dark theme" : "Light theme";
  button.setAttribute("aria-label", `Switch to ${target} theme`);
}

export function initTheme(button) {
  paint(button);
  button.addEventListener("click", () => {
    const next = currentTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(KEY, next); } catch { /* private mode: theme still applies for this visit */ }
    paint(button);
  });
  // If the user never chose, keep following the device as it changes.
  media.addEventListener("change", () => { if (!saved()) paint(button); });
}
