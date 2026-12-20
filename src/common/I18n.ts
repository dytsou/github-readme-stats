// @ts-check

const FALLBACK_LOCALE = "en";

/**
 * I18n translation class.
 */
class I18n {
  locale: string;
  translations: Record<string, Record<string, string>>;

  /**
   * Constructor.
   *
   * @param {Record<string, any>} options Options.
   * @param {string=} options.locale Locale.
   * @param {any} options.translations Translations.
   */
  constructor({
    locale,
    translations,
  }: {
    locale?: string;
    translations: Record<string, Record<string, string>>;
  }) {
    this.locale = locale || FALLBACK_LOCALE;
    this.translations = translations;
  }

  /**
   * Get translation.
   *
   * @param {string} str String to translate.
   * @returns {string} Translated string.
   */
  t(str: string) {
    if (!this.translations[str]) {
      throw new Error(`${str} Translation string not found`);
    }

    if (!this.translations[str][this.locale]) {
      throw new Error(`'${str}' translation not found for requested locale'`);
    }

    return this.translations[str][this.locale];
  }
}

export { I18n };
export default I18n;
