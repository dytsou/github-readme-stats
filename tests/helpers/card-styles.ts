import { cssToObject } from "@uppercod/css-to-object";

const VAR_REFERENCE = /var\((--[\w-]+)\)/g;

/**
 * Parses a rendered card's <style> text. `var(--name)` references are replaced with the
 * value declared on :root (the light palette), so tests can compare colors directly.
 *
 * @param {string} css The <style> text of a rendered card.
 * @returns {Record<string, any>} The parsed stylesheet, shaped like cssToObject's output.
 */
export const parseCardStyles = (css: string): Record<string, any> => {
  const styles = cssToObject(css);
  const root: Record<string, string> = styles[":host"]?.[":root "] ?? {};
  const resolve = (node: Record<string, unknown>) => {
    for (const [key, value] of Object.entries(node)) {
      if (typeof value === "string") {
        node[key] = value.replace(
          VAR_REFERENCE,
          (match: string, name: string) => root[name]?.trim() ?? match,
        );
      } else if (value && typeof value === "object") {
        resolve(value as Record<string, unknown>);
      }
    }
    return node;
  };
  return resolve(styles);
};
