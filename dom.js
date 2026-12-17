// Small DOM helpers shared by the views.

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Escape any data text before it goes into an HTML string. */
export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

/** Make a value safe to use inside an id attribute. */
export function idPart(value) {
  return String(value).replace(/[^a-zA-Z0-9_-]/g, "_");
}
