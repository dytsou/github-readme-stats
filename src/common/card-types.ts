/** Color inputs as they arrive from query params (already validated upstream). */
export type CardColorInput = {
  title_color?: string | string[];
  text_color?: string | string[];
  icon_color?: string | string[];
  bg_color?: string | string[];
  border_color?: string | string[];
  ring_color?: string | string[];
  theme?: string | string[];
};

/** Resolved card colors. `bgColor` is a gradient array when the user passed one. */
export interface CardColors {
  titleColor?: string;
  textColor?: string;
  iconColor?: string;
  bgColor?: string | string[];
  borderColor?: string;
  ringColor?: string;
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
