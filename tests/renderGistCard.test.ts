import { describe, expect, it } from "vitest";
import { queryByTestId } from "@testing-library/dom";
import "@testing-library/jest-dom";
import { parseCardStyles } from "./helpers/card-styles.js";
import { renderGistCard } from "../src/cards/gist.js";
import { themes } from "../themes/index.js";

/**
 * @type {import("../src/fetchers/gist").GistData}
 */
const data = {
  name: "test",
  nameWithOwner: "dytsou/test",
  description: "Small test repository with different Python programs.",
  language: "Python",
  starsCount: 163,
  forksCount: 19,
};

/** Reads the header, description, and icon rules from the rendered card's style block. */
const getStyles = () => {
  const stylesObject = parseCardStyles(
    document.querySelector("style").innerHTML,
  );
  return {
    header: stylesObject[":host"][".header "],
    description: stylesObject[":host"][".description "],
    icon: stylesObject[":host"][".icon "],
  };
};

describe("test renderGistCard", () => {
  it("should render correctly", () => {
    document.body.innerHTML = renderGistCard(data);

    const [header] = document.getElementsByClassName("header");

    expect(header).toHaveTextContent("test");
    expect(header).not.toHaveTextContent("dytsou");
    expect(document.getElementsByClassName("description")[0]).toHaveTextContent(
      "Small test repository with different Python programs.",
    );
    expect(queryByTestId(document.body, "starsCount")).toHaveTextContent("163");
    expect(queryByTestId(document.body, "forksCount")).toHaveTextContent("19");
    expect(queryByTestId(document.body, "lang-name")).toHaveTextContent(
      "Python",
    );
    expect(queryByTestId(document.body, "lang-color")).toHaveAttribute(
      "fill",
      "#3572A5",
    );
  });

  it("should display username in title if show_owner is true", () => {
    document.body.innerHTML = renderGistCard(data, { show_owner: true });
    const [header] = document.getElementsByClassName("header");
    expect(header).toHaveTextContent("dytsou/test");
  });

  it("should trim header if name is too long", () => {
    document.body.innerHTML = renderGistCard({
      ...data,
      name: "some-really-long-repo-name-for-test-purposes",
    });
    const [header] = document.getElementsByClassName("header");
    expect(header).toHaveTextContent("some-really-long-repo-name-for-test...");
  });

  it("should trim description if description os too long", () => {
    document.body.innerHTML = renderGistCard({
      ...data,
      description:
        "The quick brown fox jumps over the lazy dog is an English-language pangram—a sentence that contains all of the letters of the English alphabet",
    });
    expect(
      document.getElementsByClassName("description")[0].children[0].textContent,
    ).toBe("The quick brown fox jumps over the lazy dog is an");

    // em-dash (—) is 1 character, so more text fits on the line
    expect(
      document.getElementsByClassName("description")[0].children[1].textContent,
    ).toBe("English-language pangram—a sentence that contains all of");
  });

  it("should not trim description if it is short", () => {
    document.body.innerHTML = renderGistCard({
      ...data,
      description: "Small text should not trim",
    });
    expect(document.getElementsByClassName("description")[0]).toHaveTextContent(
      "Small text should not trim",
    );
  });

  it("should render emojis in description", () => {
    document.body.innerHTML = renderGistCard({
      ...data,
      description: "This is a test gist description with :heart: emoji.",
    });
    expect(document.getElementsByClassName("description")[0]).toHaveTextContent(
      "This is a test gist description with ❤️ emoji.",
    );
  });

  it.each([
    {
      name: "custom colors properly",
      options: {
        title_color: "5a0",
        icon_color: "1b998b",
        text_color: "9991",
        bg_color: "252525",
      },
      expected: {
        title: "#5a0",
        text: "#9991",
        icon: "#1b998b",
        bg: "#252525",
      },
    },
    {
      name: "custom title color with the theme",
      options: { title_color: "5a0", theme: "radical" },
      expected: {
        title: "#5a0",
        text: `#${themes.radical.text_color}`,
        icon: `#${themes.radical.icon_color}`,
        bg: `#${themes.radical.bg_color}`,
      },
    },
    {
      name: "invalid custom colors with the theme, falling back to default colors",
      options: {
        title_color: "invalid color",
        text_color: "invalid color",
        theme: "radical",
      },
      expected: {
        title: `#${themes.default.title_color}`,
        text: `#${themes.default.text_color}`,
        icon: `#${themes.radical.icon_color}`,
        bg: `#${themes.radical.bg_color}`,
      },
    },
  ])("should render $name", ({ options, expected }) => {
    document.body.innerHTML = renderGistCard(data, options);
    const styles = getStyles();

    expect(styles.header.fill.trim()).toBe(expected.title);
    expect(styles.description.fill.trim()).toBe(expected.text);
    expect(styles.icon.fill.trim()).toBe(expected.icon);
    expect(queryByTestId(document.body, "card-bg")).toHaveAttribute(
      "fill",
      expected.bg,
    );
  });

  it("should render with all the themes", () => {
    Object.keys(themes).forEach((name) => {
      document.body.innerHTML = renderGistCard(data, {
        theme: name,
      });

      const styleTag = document.querySelector("style");
      const stylesObject = parseCardStyles(styleTag.innerHTML);

      const headerClassStyles = stylesObject[":host"][".header "];
      const descClassStyles = stylesObject[":host"][".description "];
      const iconClassStyles = stylesObject[":host"][".icon "];

      expect(headerClassStyles.fill.trim()).toBe(
        `#${themes[name].title_color}`,
      );
      expect(descClassStyles.fill.trim()).toBe(`#${themes[name].text_color}`);
      expect(iconClassStyles.fill.trim()).toBe(`#${themes[name].icon_color}`);
      const backgroundElement = queryByTestId(document.body, "card-bg");
      const backgroundElementFill = backgroundElement.getAttribute("fill");
      expect([`#${themes[name].bg_color}`, "url(#gradient)"]).toContain(
        backgroundElementFill,
      );
    });
  });

  it("should not render star count or fork count if either of the are zero", () => {
    document.body.innerHTML = renderGistCard({
      ...data,
      starsCount: 0,
    });

    expect(queryByTestId(document.body, "starsCount")).toBeNull();
    expect(queryByTestId(document.body, "forksCount")).toBeInTheDocument();

    document.body.innerHTML = renderGistCard({
      ...data,
      starsCount: 1,
      forksCount: 0,
    });

    expect(queryByTestId(document.body, "starsCount")).toBeInTheDocument();
    expect(queryByTestId(document.body, "forksCount")).toBeNull();

    document.body.innerHTML = renderGistCard({
      ...data,
      starsCount: 0,
      forksCount: 0,
    });

    expect(queryByTestId(document.body, "starsCount")).toBeNull();
    expect(queryByTestId(document.body, "forksCount")).toBeNull();
  });

  it("should render without rounding", () => {
    document.body.innerHTML = renderGistCard(data, {
      border_radius: "0",
    });
    expect(document.querySelector("rect")).toHaveAttribute("rx", "0");
    document.body.innerHTML = renderGistCard(data, {});
    expect(document.querySelector("rect")).toHaveAttribute("rx", "4.5");
  });

  it("should fallback to default description", () => {
    document.body.innerHTML = renderGistCard({
      ...data,
      description: undefined,
    });
    expect(document.getElementsByClassName("description")[0]).toHaveTextContent(
      "No description provided",
    );
  });
});
