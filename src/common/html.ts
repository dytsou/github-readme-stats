import escapeHtml from "escape-html";
import sanitizeHtml from "sanitize-html";

/**
 * Encode string as HTML to prevent XSS.
 * Uses the well-known escape-html library which encodes &, <, >, ", '.
 * This is recognized by security scanners like CodeQL.
 *
 * @param {string} str String to encode.
 * @returns {string} Encoded string.
 */
const encodeHTML = (str: string) => {
  // escape-html handles XSS-critical characters: & < > " '
  // Also remove backspace (U+0008) which could cause display issues.
  // Use a string literal (not a regex) so scanners do not flag a control char.
  return escapeHtml(str).replaceAll("\b", "");
};

/**
 * Escape CSS/attribute value to prevent XSS in SVG attributes.
 * This function ensures that color values and other CSS values
 * are safe to use in SVG attribute contexts.
 *
 * @param {string|string[]} value The CSS/attribute value to escape.
 * @returns {string} Escaped value safe for use in SVG attributes.
 */
const escapeCSSValue = (value: string) => {
  // Convert non-string values (e.g., arrays for gradients) to string first
  const strValue = typeof value === "string" ? value : String(value);

  // Escape quotes and special characters that could break out of attribute context
  const cssEscaped = strValue
    .replaceAll("\\", String.raw`\\`) // Escape backslashes first
    .replaceAll('"', String.raw`\"`) // Escape double quotes
    .replaceAll("'", String.raw`\'`) // Escape single quotes
    .replaceAll("\n", String.raw`\A `) // Escape newlines
    .replaceAll("\r", "") // Remove carriage returns
    .replaceAll("\f", "") // Remove form feeds
    .replaceAll("<", String.raw`\3C `) // Escape less-than
    .replaceAll(">", String.raw`\3E `); // Escape greater-than

  // HTML-encode last: a bare `\"` does not stop a `"` from closing an XML attribute
  return encodeHTML(cssEscaped);
};

/** SVG elements the card renderers emit. */
const SVG_TAGS = [
  "circle",
  "defs",
  "desc",
  "g",
  "line",
  "linearGradient",
  "mask",
  "path",
  "polyline",
  "rect",
  "stop",
  "style",
  "svg",
  "text",
  "title",
  "tspan",
];

/** SVG attributes the card renderers emit. Event handlers and links are never listed. */
const SVG_ATTRIBUTES = [
  "alignment-baseline",
  "aria-hidden",
  "aria-labelledby",
  "class",
  "cx",
  "cy",
  "d",
  "data-testid",
  "data-view-component",
  "dominant-baseline",
  "dx",
  "dy",
  "fill",
  "fill-rule",
  "gradientTransform",
  "gradientUnits",
  "height",
  "id",
  "mask",
  "offset",
  "points",
  "r",
  "role",
  "rx",
  "ry",
  "size",
  "stop-color",
  "stroke",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-opacity",
  "stroke-width",
  "style",
  "text-anchor",
  "transform",
  "version",
  "viewBox",
  "width",
  "x",
  "x1",
  "x2",
  "xmlns",
  "y",
  "y1",
  "y2",
];

/**
 * Keeps only the SVG allowlist, so markup reaching a card body cannot carry
 * scripts, event handlers or links.
 * shortcut: the allowlist is hand-maintained, a new SVG attribute is dropped until it is added here.
 *
 * @param {string} markup SVG markup built by the card renderers.
 * @returns {string} The same markup without anything outside the allowlist.
 */
const sanitizeSvg = (markup: string) =>
  sanitizeHtml(markup, {
    allowedTags: SVG_TAGS,
    allowedAttributes: { "*": SVG_ATTRIBUTES },
    // <style> is kept; the renderers escape the CSS values it contains.
    allowVulnerableTags: true,
    parser: {
      xmlMode: true,
      lowerCaseTags: false,
      lowerCaseAttributeNames: false,
    },
  });

export { encodeHTML, escapeCSSValue, sanitizeSvg };
