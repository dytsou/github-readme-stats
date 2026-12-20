import { data_stats } from "../fixtures/api-stats.js";
import api from "../../api/index.js";
import { createFetchMock } from "../helpers/fetch-mock.js";
import { it, vi } from "vitest";
import { runAndLogStats } from "./utils.js";

const mock = createFetchMock();

const faker = (query, data) => {
  const req = {
    query: {
      username: "dytsou",
      ...query,
    },
  };
  const res = {
    setHeader: vi.fn(),
    send: vi.fn(),
  };
  mock.onPost("https://api.github.com/graphql").replyOnce(200, data);

  return { req, res };
};

it("test /api", async () => {
  await runAndLogStats("test /api", async () => {
    const { req, res } = faker({}, data_stats);

    await api(req, res);
  });
});
