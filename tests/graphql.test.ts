import { describe, expect, it } from "vitest";
import { CustomError } from "../src/common/error.js";
import { throwIfGraphQLErrors } from "../src/common/graphql.js";
import type { GitHubResponse } from "../src/common/http.js";

const response = (errors: unknown[]): GitHubResponse => ({
  status: 200,
  headers: {},
  data: { errors },
});

describe("throwIfGraphQLErrors", () => {
  it("reports a generic GraphQL message as GRAPHQL_ERROR", () => {
    let thrown: unknown;
    try {
      throwIfGraphQLErrors(response([{ message: "Something broke" }]));
    } catch (err) {
      thrown = err;
    }
    expect(thrown).toBeInstanceOf(CustomError);
    expect((thrown as CustomError).type).toBe(CustomError.GRAPHQL_ERROR);
    expect((thrown as CustomError).secondaryMessage).toBe(
      "Please try again later",
    );
  });

  it("does nothing when the errors array is empty", () => {
    expect(() => throwIfGraphQLErrors(response([]))).not.toThrow();
  });
});
