import type { CardColorInput } from "./card-types.js";

import { themes } from "../../themes/index.js";

/** A theme entry: the four core colors are on every theme, border and ring are optional. */
type ThemeColors = {
  title_color: string;
  icon_color: string;
  text_color: string;
  bg_color: string;
  border_color?: string;
  ring_color?: string;
};

/**
 * Checks if a string is a valid hex color.
 *
 * @param {string} hexColor String to check.
 * @returns {boolean} True if the given string is a valid hex color.
 */
const isValidHexColor = (hexColor: string) => {
  return new RegExp(
    /^([A-Fa-f0-9]{8}|[A-Fa-f0-9]{6}|[A-Fa-f0-9]{3}|[A-Fa-f0-9]{4})$/,
  ).test(hexColor);
};

/**
 * Check if the given string is a valid gradient.
 *
 * @param {string[]} colors Array of colors.
 * @returns {boolean} True if the given string is a valid gradient.
 */
const isValidGradient = (colors: string[]) => {
  return (
    colors.length > 2 &&
    colors.slice(1).every((color: string) => isValidHexColor(color))
  );
};

/**
 * Retrieves a gradient if color has more than one valid hex codes else a single color.
 *
 * @param {string} color The color to parse.
 * @param {string | string[]} fallbackColor The fallback color.
 * @returns {string | string[]} The gradient or color.
 */
const fallbackColor = (
  color: string | undefined,
  fallbackColor: string | string[],
) => {
  let gradient: string[] | null = null;

  const colors = color ? color.split(",") : [];
  if (colors.length > 1 && isValidGradient(colors)) {
    gradient = colors;
  }

  return (
    gradient || (isValidHexColor(color ?? "") && `#${color}`) || fallbackColor
  );
};

/**
 * Object containing card colors.
 * @typedef {{
 *  titleColor: string;
 *  iconColor: string;
 *  textColor: string;
 *  bgColor: string | string[];
 *  borderColor: string;
 *  ringColor: string;
 * }} CardColors
 */

type ResolvedCardColors = {
  titleColor: string;
  iconColor: string;
  textColor: string;
  bgColor: string | string[];
  borderColor: string;
  ringColor: string;
  darkColors?: ResolvedCardColors;
};

/**
 * Returns theme based colors with proper overrides and defaults.
 *
 * @param args Function arguments.
 * @param {string=} args.title_color Card title color.
 * @param {string=} args.text_color Card text color.
 * @param {string=} args.icon_color Card icon color.
 * @param {string=} args.bg_color Card background color.
 * @param {string=} args.border_color Card border color.
 * @param {string=} args.ring_color Card ring color.
 * @param {string=} args.theme Card theme.
 * @returns {CardColors} Card colors.
 */
const getCardColors = ({
  title_color,
  text_color,
  icon_color,
  bg_color,
  border_color,
  ring_color,
  theme,
  baseTheme = "default",
}: CardColorInput): ResolvedCardColors => {
  const defaultTheme = themes.default;
  const isThemeProvided = theme !== null && theme !== undefined;
  // No theme and no color overrides: the card follows the viewer's light/dark setting.
  const followsColorScheme =
    !isThemeProvided &&
    ![
      title_color,
      text_color,
      icon_color,
      bg_color,
      border_color,
      ring_color,
    ].some(Boolean);

  const selectedTheme: ThemeColors = isThemeProvided
    ? (themes as Record<string, ThemeColors>)[theme]
    : (themes as Record<string, ThemeColors>)[baseTheme];

  const defaultBorderColor =
    "border_color" in selectedTheme
      ? selectedTheme.border_color
      : defaultTheme.border_color;

  // get the color provided by the user else the theme color
  // finally if both colors are invalid fallback to default theme
  const titleColor = fallbackColor(
    title_color || selectedTheme.title_color,
    "#" + defaultTheme.title_color,
  );

  // get the color provided by the user else the theme color
  // finally if both colors are invalid we use the titleColor
  const ringColor = fallbackColor(
    ring_color || selectedTheme.ring_color,
    titleColor,
  );
  const iconColor = fallbackColor(
    icon_color || selectedTheme.icon_color,
    "#" + defaultTheme.icon_color,
  );
  const textColor = fallbackColor(
    text_color || selectedTheme.text_color,
    "#" + defaultTheme.text_color,
  );
  const bgColor = fallbackColor(
    bg_color || selectedTheme.bg_color,
    "#" + defaultTheme.bg_color,
  );

  const borderColor = fallbackColor(
    border_color || defaultBorderColor,
    "#" + defaultBorderColor,
  );

  if (
    typeof titleColor !== "string" ||
    typeof textColor !== "string" ||
    typeof ringColor !== "string" ||
    typeof iconColor !== "string" ||
    typeof borderColor !== "string"
  ) {
    throw new TypeError(
      "Unexpected behavior, all colors except background should be string.",
    );
  }

  return {
    titleColor,
    iconColor,
    textColor,
    bgColor,
    borderColor,
    ringColor,
    // The dark counterpart uses the built-in dark theme; it sets its own border because that theme has none.
    ...(followsColorScheme
      ? { darkColors: getCardColors({ theme: "dark", border_color: "30363d" }) }
      : {}),
  };
};

/**
 * Validates and canonicalizes color parameters to prevent XSS.
 * Returns a canonicalized color string (hex digits without #) for valid colors,
 * or undefined for invalid colors, allowing renderError to use safe defaults.
 * This ensures we never output user-controlled strings directly.
 * Note: Returns without # prefix to match getCardColors expectations.
 *
 * @param {string|undefined} color The color value to validate and canonicalize.
 * @returns {string|undefined} Canonicalized color (hex without #) or undefined.
 */
const validateColor = (color: unknown) => {
  if (!color || typeof color !== "string") {
    return undefined;
  }
  // Remove leading # if present and trim whitespace
  const hexColor = color.replace(/^#/, "").trim();
  // Only allow 3, 4, 6, or 8 digit hex codes - strict validation
  if (
    /^(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{4}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/.test(
      hexColor,
    )
  ) {
    // Return canonicalized format: validated hex lowercase (never the original user string)
    // Note: No # prefix as getCardColors expects colors without #
    return hexColor.toLowerCase();
  }
  return undefined;
};

/**
 * Validates theme parameter to prevent XSS.
 * Returns undefined for invalid themes, allowing renderError to use safe defaults.
 *
 * @param {string|undefined} theme The theme name to validate.
 * @returns {string|undefined} Validated theme name or undefined.
 */
const validateTheme = (theme: unknown) => {
  if (!theme || typeof theme !== "string") {
    return undefined;
  }
  // Check if theme exists in themes object (whitelist validation)
  return (themes as Record<string, unknown>)[theme] ? theme : undefined;
};

export {
  isValidHexColor,
  isValidGradient,
  getCardColors,
  validateColor,
  validateTheme,
};
