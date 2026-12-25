/** Validated color inputs, as getCardColors receives them (a gradient is a comma-separated string). */
export type CardColorInput = {
  title_color?: string;
  text_color?: string;
  icon_color?: string;
  bg_color?: string;
  border_color?: string;
  ring_color?: string;
  theme?: string;
  /** Theme used when `theme` is not given. Defaults to "default". */
  baseTheme?: string;
};

/** Raw query values before validation; the validators accept any value. */
export type RawColorInput = { [K in keyof CardColorInput]?: unknown };

/** Resolved card colors. `bgColor` is a gradient array when the user passed one. */
export interface CardColors {
  titleColor?: string;
  textColor?: string;
  iconColor?: string;
  bgColor?: string | string[];
  borderColor?: string;
  ringColor?: string;
  darkColors?: CardColors;
}

/** Options accepted by the Card constructor. */
export interface CardOptions {
  width?: number;
  height?: number;
  border_radius?: number | string;
  colors?: CardColors;
  customTitle?: string;
  defaultTitle?: string;
  titlePrefixIcon?: string;
}
