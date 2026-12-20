import { vi, afterEach, describe, expect, it } from "vitest";
import "@testing-library/jest-dom";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import wakatime from "../api/wakatime.js";
import { renderWakatimeCard } from "../src/cards/wakatime.js";
import { CACHE_TTL, DURATIONS } from "../src/common/cache.js";
import { wakaTimeData } from "./fixtures/wakatime-data.js";

const mock = new MockAdapter(axios);

afterEach(() => {
  mock.reset();
});

describe("Test /api/wakatime", () => {
  it("should test the request", async () => {
    const username = "dytsou";
    const req = { query: { username } };
    const res = { setHeader: vi.fn(), send: vi.fn() };
    mock
      .onGet(
        `https://wakatime.com/api/v1/users/${username}/stats?is_including_today=true`,
      )
      .reply(200, wakaTimeData);

    await wakatime(req, res);

    expect(res.setHeader).toHaveBeenCalledWith(
      "Content-Type",
      "image/svg+xml; charset=utf-8",
    );
    expect(res.send).toHaveBeenCalledWith(
      renderWakatimeCard(wakaTimeData.data, {}),
    );
  });

  it("should have proper cache", async () => {
    const username = "dytsou";
    const req = { query: { username } };
    const res = { setHeader: vi.fn(), send: vi.fn() };
    mock
      .onGet(
        `https://wakatime.com/api/v1/users/${username}/stats?is_including_today=true`,
      )
      .reply(200, wakaTimeData);

    await wakatime(req, res);

    expect(res.setHeader).toHaveBeenCalledWith(
      "Content-Type",
      "image/svg+xml; charset=utf-8",
    );
    expect(res.setHeader).toHaveBeenCalledWith(
      "Cache-Control",
      `max-age=${CACHE_TTL.WAKATIME_CARD.DEFAULT}, ` +
        `s-maxage=${CACHE_TTL.WAKATIME_CARD.DEFAULT}, ` +
        `stale-while-revalidate=${DURATIONS.ONE_DAY}`,
    );
  });
});
