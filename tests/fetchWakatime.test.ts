import { afterEach, describe, expect, it } from "vitest";
import "@testing-library/jest-dom";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import { fetchWakatimeStats } from "../src/fetchers/wakatime.js";
import { wakaTimeData } from "./fixtures/wakatime-data.js";

const mock = new MockAdapter(axios);

afterEach(() => {
  mock.reset();
});

describe("WakaTime fetcher", () => {
  it("should fetch correct WakaTime data", async () => {
    const username = "dytsou";
    const encodedUsername = encodeURIComponent(username);
    mock
      .onGet(
        `https://wakatime.com/api/v1/users/${encodedUsername}/stats?is_including_today=true`,
      )
      .reply(200, wakaTimeData);

    const repo = await fetchWakatimeStats({ username });
    expect(repo).toStrictEqual(wakaTimeData.data);
    expect(mock.history.get[0].fetchOptions).toEqual({ cache: "no-store" });
  });

  it("should fetch correct WakaTime data with custom api_domain", async () => {
    const username = "dytsou";
    const encodedUsername = encodeURIComponent(username);
    mock
      .onGet(
        `https://api.wakatime.com/api/v1/users/${encodedUsername}/stats?is_including_today=true`,
      )
      .reply(200, wakaTimeData);

    const repo = await fetchWakatimeStats({
      username,
      api_domain: "api.wakatime.com",
    });
    expect(repo).toStrictEqual(wakaTimeData.data);
  });

  it("should throw error if username param missing", async () => {
    mock.onGet(/\/https:\/\/wakatime\.com\/api/).reply(404, wakaTimeData);

    await expect(
      fetchWakatimeStats("noone" as unknown as { username: string }),
    ).rejects.toThrow(
      'Missing params "username" make sure you pass the parameters in URL',
    );
  });

  it("should throw error if username is not found", async () => {
    const username = "noone";
    const encodedUsername = encodeURIComponent(username);
    mock
      .onGet(
        `https://wakatime.com/api/v1/users/${encodedUsername}/stats?is_including_today=true`,
      )
      .reply(404, wakaTimeData);

    await expect(fetchWakatimeStats({ username })).rejects.toThrow(
      "Could not resolve to a User with the login of 'noone'",
    );
  });

  it("should throw error if api_domain is not whitelisted", async () => {
    await expect(
      fetchWakatimeStats({
        username: "test",
        api_domain: "evil.com",
      }),
    ).rejects.toThrow(
      "Invalid API domain. Only whitelisted WakaTime domains are allowed.",
    );
  });

  it("should throw error if api_domain is localhost (SSRF attempt)", async () => {
    await expect(
      fetchWakatimeStats({
        username: "test",
        api_domain: "localhost:8080",
      }),
    ).rejects.toThrow(
      "Invalid API domain. Only whitelisted WakaTime domains are allowed.",
    );
  });

  it("should reject domain with protocol injection (SSRF attempt)", async () => {
    await expect(
      fetchWakatimeStats({
        username: "test",
        api_domain: "http://evil.com",
      }),
    ).rejects.toThrow(
      "Invalid API domain. Only whitelisted WakaTime domains are allowed.",
    );
  });

  it.each([
    ["port", "wakatime.com:8080"],
    ["path", "wakatime.com/evil"],
    ["user info", "user@wakatime.com"],
    ["trailing slash", "wakatime.com/"],
  ])(
    "should normalize %s and use only hostname (SSRF protection)",
    async (_caseName, api_domain) => {
      const username = "dytsou";
      const encodedUsername = encodeURIComponent(username);
      mock
        .onGet(
          `https://wakatime.com/api/v1/users/${encodedUsername}/stats?is_including_today=true`,
        )
        .reply(200, wakaTimeData);

      const repo = await fetchWakatimeStats({
        username,
        api_domain,
      });
      expect(repo).toStrictEqual(wakaTimeData.data);
    },
  );

  it("should reject domain with mixed attack (SSRF attempt)", async () => {
    await expect(
      fetchWakatimeStats({
        username: "test",
        api_domain: "wakatime.com@evil.com",
      }),
    ).rejects.toThrow(
      "Invalid API domain. Only whitelisted WakaTime domains are allowed.",
    );
  });

  it("should accept valid domain with protocol prefix (normalized)", async () => {
    const username = "dytsou";
    const encodedUsername = encodeURIComponent(username);
    mock
      .onGet(
        `https://api.wakatime.com/api/v1/users/${encodedUsername}/stats?is_including_today=true`,
      )
      .reply(200, wakaTimeData);

    const repo = await fetchWakatimeStats({
      username,
      api_domain: "https://api.wakatime.com",
    });
    expect(repo).toStrictEqual(wakaTimeData.data);
  });

  it("should handle username with special characters", async () => {
    const username = "user@example.com";
    const encodedUsername = encodeURIComponent(username);
    mock
      .onGet(
        `https://wakatime.com/api/v1/users/${encodedUsername}/stats?is_including_today=true`,
      )
      .reply(200, wakaTimeData);

    const repo = await fetchWakatimeStats({ username });
    expect(repo).toStrictEqual(wakaTimeData.data);
  });
});

export { wakaTimeData };
