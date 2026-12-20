import { describe, expect, it } from "vitest";
import { sanitizeSvg } from "../src/common/html.js";

describe("sanitizeSvg", () => {
  it("drops scripts, event handlers and links but keeps card markup", () => {
    const out = sanitizeSvg(
      `<script>alert(1)</script><circle r="1" onclick="a()" fill="red"/>` +
        `<a href="javascript:alert(2)"><text>x</text></a>` +
        `<defs><linearGradient id="g" gradientUnits="userSpaceOnUse">` +
        `<stop offset="0%" stop-color="#fff"/></linearGradient>` +
        `<mask id="m"><rect width="1" height="1"/></mask></defs>` +
        `<style>.a { fill: red }</style>`,
    );

    expect(out).not.toMatch(/script|onclick|javascript:|<a[ >]/);
    expect(out).toContain('fill="red"');
    expect(out).toContain('gradientUnits="userSpaceOnUse"');
    expect(out).toContain("<linearGradient");
    expect(out).toContain("<mask");
    expect(out).toContain(".a { fill: red }");
  });
});
