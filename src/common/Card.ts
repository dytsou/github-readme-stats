import type { CardColors, CardOptions } from "./card-types.js";

import { encodeHTML, escapeCSSValue, sanitizeSvg } from "./html.js";
import { flexLayout } from "./render.js";

class Card {
  width: number;
  height: number;
  hideBorder = false;
  hideTitle = false;
  border_radius: number | string;
  colors: CardColors;
  title: string;
  css = "";
  paddingX = 25;
  paddingY = 35;
  titlePrefixIcon: string | undefined;
  animations = true;
  a11yTitle = "";
  a11yDesc = "";

  /**
   * Creates a new card instance.
   *
   * @param args Card arguments.
   * @param {number=} args.width Card width.
   * @param {number=} args.height Card height.
   * @param {number=} args.border_radius Card border radius.
   * @param {string=} args.customTitle Card custom title.
   * @param {string=} args.defaultTitle Card default title.
   * @param {string=} args.titlePrefixIcon Card title prefix icon.
   * @param [args.colors={}] Card colors arguments.
   * @param {string=} args.colors.titleColor Card title color.
   * @param {string=} args.colors.textColor Card text color.
   * @param {string=} args.colors.iconColor Card icon color.
   * @param {string|string[]=} args.colors.bgColor Card background color.
   * @param {string=} args.colors.borderColor Card border color.
   */
  constructor({
    width = 100,
    height = 100,
    border_radius = 4.5,
    colors = {} as CardColors,
    customTitle,
    defaultTitle = "",
    titlePrefixIcon,
  }: CardOptions) {
    this.width = width;
    this.height = height;

    // render() writes this into rx="..." unescaped, so it must be a number.
    const radius = Number(border_radius);
    this.border_radius = Number.isFinite(radius) ? radius : 4.5;

    // returns theme based colors with proper overrides and defaults
    this.colors = colors;
    this.title =
      customTitle === undefined
        ? encodeHTML(defaultTitle)
        : encodeHTML(customTitle);

    this.titlePrefixIcon = titlePrefixIcon;
  }

  /**
   * @returns {void}
   */
  disableAnimations() {
    this.animations = false;
  }

  /**
   * @param props The props object.
   * @param {string} props.title Accessibility title.
   * @param {string} props.desc Accessibility description.
   * @returns {void}
   */
  setAccessibilityLabel({ title, desc }: { title: string; desc: string }) {
    this.a11yTitle = title;
    this.a11yDesc = desc;
  }

  /**
   * @param {string} value The CSS to add to the card.
   * @returns {void}
   */
  setCSS(value: string) {
    this.css = value;
  }

  /**
   * @param {boolean} value Whether to hide the border or not.
   * @returns {void}
   */
  setHideBorder(value: boolean) {
    this.hideBorder = value;
  }

  /**
   * @param {boolean} value Whether to hide the title or not.
   * @returns {void}
   */
  setHideTitle(value: boolean) {
    this.hideTitle = value;
    if (value) {
      this.height -= 30;
    }
  }

  /**
   * @param {string} text The title to set.
   * @returns {void}
   */
  setTitle(text: string) {
    this.title = text;
  }

  /**
   * @returns {string} The rendered card title.
   */
  renderTitle() {
    const titleText = `
      <text
        x="0"
        y="0"
        class="header"
        data-testid="header"
      >${this.title}</text>
    `;

    const prefixIcon = `
      <svg
        class="icon"
        x="0"
        y="-13"
        viewBox="0 0 16 16"
        version="1.1"
        width="16"
        height="16"
      >
        ${this.titlePrefixIcon}
      </svg>
    `;
    return `
      <g
        data-testid="card-title"
        transform="translate(${this.paddingX}, ${this.paddingY})"
      >
        ${flexLayout({
          items: [this.titlePrefixIcon ? prefixIcon : "", titleText],
          gap: 25,
        }).join("")}
      </g>
    `;
  }

  /**
   * @returns {string} The rendered card gradient.
   */
  renderGradient() {
    if (typeof this.colors.bgColor !== "object") {
      return "";
    }

    const gradients = this.colors.bgColor.slice(1);
    return typeof this.colors.bgColor === "object"
      ? `
        <defs>
          <linearGradient
            id="gradient"
            gradientTransform="rotate(${this.colors.bgColor[0]})"
            gradientUnits="userSpaceOnUse"
          >
            ${gradients.map((grad: string, index: number) => {
              const offset = (index * 100) / (gradients.length - 1);
              return `<stop offset="${offset}%" stop-color="#${grad}" />`;
            })}
          </linearGradient>
        </defs>
        `
      : "";
  }

  /**
   * CSS custom properties for one palette. Card CSS reads these, so a dark media query can swap them.
   *
   * @param {CardColors} colors Palette to write out.
   * @returns {string} Declarations for the :root element.
   */
  renderColorVars(colors: CardColors) {
    const bg =
      typeof colors.bgColor === "object"
        ? "url(#gradient)"
        : escapeCSSValue(colors.bgColor || "");
    return `--card-title: ${escapeCSSValue(colors.titleColor || "")}; --card-text: ${escapeCSSValue(colors.textColor || "")}; --card-icon: ${escapeCSSValue(colors.iconColor || "")}; --card-ring: ${escapeCSSValue(colors.ringColor || colors.titleColor || "")}; --card-border: ${escapeCSSValue(colors.borderColor || "")}; --card-bg: ${bg};`;
  }

  /**
   * Retrieves css animations for a card.
   *
   * @returns {string} Animation css.
   */
  getAnimations = () => {
    return `
      /* Animations */
      @keyframes scaleInAnimation {
        from {
          transform: translate(-5px, 5px) scale(0);
        }
        to {
          transform: translate(-5px, 5px) scale(1);
        }
      }
      @keyframes fadeInAnimation {
        from {
          opacity: 0;
        }
        to {
          opacity: 1;
        }
      }
    `;
  };

  /**
   * Renders the card with inner body HTML/SVG.
   *
   * **Security Model:**
   * This method accepts pre-built SVG content from internal rendering functions.
   * All user-controlled data (custom_title, descriptions, language names, etc.)
   * MUST be sanitized using `escapeHtml()` or `escapeCSSValue()` BEFORE being
   * included in the body content. The sanitization happens at the data entry points
   * in the individual card rendering functions (stats.js, repo.js, gist.js, etc.),
   * not at this aggregation point.
   *
   * This is a trusted internal API - the body parameter contains SVG elements
   * that have already been constructed with proper escaping of dynamic values.
   *
   * @param {string} body The inner body of the card (pre-sanitized SVG content).
   * @returns {string} The rendered card.
   */
  render(body: string) {
    // Security: body contains pre-sanitized SVG from internal render functions.
    // User inputs are escaped at source using escapeHtml() before reaching here.
    // Sanitize color values to prevent XSS in SVG attributes
    // Light values also go in presentation attributes, so the background survives where <style> is ignored.
    const safeBorderColor = escapeCSSValue(this.colors.borderColor || "");
    const safeBgColor =
      typeof this.colors.bgColor === "object"
        ? "url(#gradient)"
        : escapeCSSValue(this.colors.bgColor || "");
    const colorVars = this.renderColorVars(this.colors);
    const darkColorVars = this.colors.darkColors
      ? `@media (prefers-color-scheme: dark) { :root { ${this.renderColorVars(this.colors.darkColors)} } }`
      : "";

    return `
      <svg
        width="${this.width}"
        height="${this.height}"
        viewBox="0 0 ${this.width} ${this.height}"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-labelledby="descId"
      >
        <title id="titleId">${encodeHTML(this.a11yTitle)}</title>
        <desc id="descId">${encodeHTML(this.a11yDesc)}</desc>
        <style>
          :root { ${colorVars} }
          ${darkColorVars}
          .card-bg { fill: var(--card-bg); }
          .card-border { stroke: var(--card-border); }
          .header {
            font: 600 18px 'Segoe UI', Ubuntu, Sans-Serif;
            fill: var(--card-title);
            animation: fadeInAnimation 0.8s ease-in-out forwards;
          }
          @supports(-moz-appearance: auto) {
            /* Selector detects Firefox */
            .header { font-size: 15.5px; }
          }
          ${this.css}

          ${this.getAnimations()}
          ${
            this.animations === false
              ? `
      * { animation-duration: 0s !important; animation-delay: 0s !important; }
      .stagger { opacity: 1 !important; }
      #rect-mask rect { animation: none !important; }
      .lang-progress { animation: none !important; }
    `
              : ""
          }
        </style>

        ${this.renderGradient()}

        <rect
          data-testid="card-bg"
          x="0.5"
          y="0.5"
          rx="${this.border_radius}"
          height="99%"
          class="card-bg card-border"
          stroke="${safeBorderColor}"
          width="${this.width - 1}"
          fill="${safeBgColor}"
          stroke-opacity="${this.hideBorder ? 0 : 1}"
        />

        ${this.hideTitle ? "" : this.renderTitle()}

        <g
          data-testid="main-card-body"
          transform="translate(0, ${
            this.hideTitle ? this.paddingX : this.paddingY + 20
          })"
        >
          ${sanitizeSvg(body)}
        </g>
      </svg>
    `;
  }
}

export { Card };
export default Card;
