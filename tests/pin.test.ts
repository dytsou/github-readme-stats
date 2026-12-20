import { vi, afterEach, describe, expect, it } from "vitest";
import "@testing-library/jest-dom";
import pin from "../api/pin.js";
import { fetchRepo } from "../src/fetchers/repo.js";
import { renderRepoCard } from "../src/cards/repo.js";
import { MissingParamError } from "../src/common/error.js";
import { renderError } from "../src/common/render.js";
import { CACHE_TTL, DURATIONS } from "../src/common/cache.js";

// The fetch and the card are covered by their own tests; here only pin's handling is checked.
vi.mock("../src/fetchers/repo.js", () => ({
  fetchRepo: vi.fn(),
}));
vi.mock("../src/cards/repo.js", () => ({
  renderRepoCard: vi.fn(() => "<svg>mock repo card</svg>"),
}));

// An empty repository: pin only passes it through to the mocked card.
const repoData = {} as Awaited<ReturnType<typeof fetchRepo>>;

afterEach(() => {
  vi.mocked(fetchRepo).mockReset();
  vi.mocked(renderRepoCard).mockClear();
});

describe("Test /api/pin", () => {
  it("should test the request", async () => {
    const req = {
      query: {
        username: "example-user",
        repo: "example-repo",
      },
    };
    const res = {
      setHeader: vi.fn(),
      send: vi.fn(),
    };
    vi.mocked(fetchRepo).mockResolvedValueOnce(repoData);

    await pin(req, res);

    expect(res.setHeader).toHaveBeenCalledWith(
      "Content-Type",
      "image/svg+xml; charset=utf-8",
    );
    expect(fetchRepo).toHaveBeenCalledWith("example-user", "example-repo");
    expect(renderRepoCard).toHaveBeenCalledWith(repoData, expect.any(Object));
    expect(res.send).toHaveBeenCalledWith("<svg>mock repo card</svg>");
  });

  it("should get the query options", async () => {
    const req = {
      query: {
        username: "example-user",
        repo: "example-repo",
        title_color: "fff",
        icon_color: "fff",
        text_color: "fff",
        bg_color: "fff",
      },
    };
    const res = {
      setHeader: vi.fn(),
      send: vi.fn(),
    };
    vi.mocked(fetchRepo).mockResolvedValueOnce(repoData);

    await pin(req, res);

    expect(res.setHeader).toHaveBeenCalledWith(
      "Content-Type",
      "image/svg+xml; charset=utf-8",
    );
    expect(renderRepoCard).toHaveBeenCalledWith(
      repoData,
      expect.objectContaining({
        title_color: "fff",
        icon_color: "fff",
        text_color: "fff",
        bg_color: "fff",
      }),
    );
  });

  it("should render error card if user repo not found", async () => {
    const req = {
      query: {
        username: "example-user",
        repo: "example-repo",
      },
    };
    const res = {
      setHeader: vi.fn(),
      send: vi.fn(),
    };
    vi.mocked(fetchRepo).mockRejectedValueOnce(
      new Error("User Repository Not found"),
    );

    await pin(req, res);

    expect(res.setHeader).toHaveBeenCalledWith(
      "Content-Type",
      "image/svg+xml; charset=utf-8",
    );
    expect(res.send).toHaveBeenCalledWith(
      renderError({ message: "User Repository Not found" }),
    );
  });

  it("should render error card if org repo not found", async () => {
    const req = {
      query: {
        username: "example-user",
        repo: "example-repo",
      },
    };
    const res = {
      setHeader: vi.fn(),
      send: vi.fn(),
    };
    vi.mocked(fetchRepo).mockRejectedValueOnce(
      new Error("Organization Repository Not found"),
    );

    await pin(req, res);

    expect(res.setHeader).toHaveBeenCalledWith(
      "Content-Type",
      "image/svg+xml; charset=utf-8",
    );
    expect(res.send).toHaveBeenCalledWith(
      renderError({ message: "Organization Repository Not found" }),
    );
  });

  it("should render error card if username in blacklist", async () => {
    const req = {
      query: {
        username: "renovate-bot",
        repo: "example-repo",
      },
    };
    const res = {
      setHeader: vi.fn(),
      send: vi.fn(),
    };

    await pin(req, res);

    expect(res.setHeader).toHaveBeenCalledWith(
      "Content-Type",
      "image/svg+xml; charset=utf-8",
    );
    expect(fetchRepo).not.toHaveBeenCalled();
    expect(res.send).toHaveBeenCalledWith(
      renderError({
        message: "This username is blacklisted",
        secondaryMessage: "Please deploy your own instance",
        renderOptions: { show_repo_link: false },
      }),
    );
  });

  it("should silently ignore invalid locale and render card normally", async () => {
    const req = {
      query: {
        username: "example-user",
        repo: "example-repo",
        locale: "asdf",
      },
    };
    const res = {
      setHeader: vi.fn(),
      send: vi.fn(),
    };
    vi.mocked(fetchRepo).mockResolvedValueOnce(repoData);

    await pin(req, res);

    expect(res.setHeader).toHaveBeenCalledWith(
      "Content-Type",
      "image/svg+xml; charset=utf-8",
    );
    // Invalid locale is silently ignored (defaults to undefined)
    // Request should continue normally and render the card
    expect(res.send).toHaveBeenCalled();
    const sentData = res.send.mock.calls[0][0];
    expect(sentData).toContain("<svg");
    expect(sentData).not.toContain("Language not found");
    expect(sentData).not.toContain("Something went wrong");
  });

  it("should render error card if missing required parameters", async () => {
    const req = {
      query: {},
    };
    const res = {
      setHeader: vi.fn(),
      send: vi.fn(),
    };
    vi.mocked(fetchRepo).mockRejectedValueOnce(
      new MissingParamError(
        ["username", "repo"],
        "/api/pin?username=USERNAME&amp;repo=REPO_NAME",
      ),
    );

    await pin(req, res);

    expect(res.setHeader).toHaveBeenCalledWith(
      "Content-Type",
      "image/svg+xml; charset=utf-8",
    );
    expect(res.send).toHaveBeenCalledWith(
      renderError({
        message:
          'Missing params "username", "repo" make sure you pass the parameters in URL',
        secondaryMessage: "/api/pin?username=USERNAME&amp;repo=REPO_NAME",
        renderOptions: { show_repo_link: false },
      }),
    );
  });

  it("should have proper cache", async () => {
    const req = {
      query: {
        username: "example-user",
        repo: "example-repo",
      },
    };
    const res = {
      setHeader: vi.fn(),
      send: vi.fn(),
    };
    vi.mocked(fetchRepo).mockResolvedValueOnce(repoData);

    await pin(req, res);

    expect(res.setHeader).toHaveBeenCalledWith(
      "Content-Type",
      "image/svg+xml; charset=utf-8",
    );
    expect(res.setHeader).toHaveBeenCalledWith(
      "Cache-Control",
      `max-age=${CACHE_TTL.PIN_CARD.DEFAULT}, ` +
        `s-maxage=${CACHE_TTL.PIN_CARD.DEFAULT}, ` +
        `stale-while-revalidate=${DURATIONS.ONE_DAY}`,
    );
  });
});
