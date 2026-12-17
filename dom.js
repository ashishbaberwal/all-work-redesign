// Small DOM helpers shared by the views.

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Escape any data text before it goes into an HTML string. */
export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

/**
 * Make a value safe to use inside an id attribute. Letters, digits and "-" pass through;
 * anything else becomes "_<code>_", so different inputs never map to the same id.
 */
export function idPart(value) {
  return String(value).replace(/[^a-zA-Z0-9-]/g, (c) => `_${c.codePointAt(0).toString(36)}_`);
}
