import { describe, expect, it } from "vitest";
import {
  readTradeJson,
  TradeSiteError,
} from "@/web/price-check/trade/TradeSiteError";

const LOGIN_PAGE = "<!DOCTYPE html><title>Path of Exile</title>";

describe("an answer of the trade site", () => {
  it("is read when it is fine", async () => {
    const answer = new Response('{"result":["a"],"error":null}');
    expect(await readTradeJson(answer)).toMatchObject({ result: ["a"] });
  });

  it.each([
    ["a web page instead of data", LOGIN_PAGE, 200, "page"],
    ["a maintenance page", LOGIN_PAGE, 503, "status"],
    ["an empty answer", "", 502, "status"],
    ["data without an explanation", "{}", 403, "status"],
    ["nothing at all", "null", 500, "status"],
    [
      "too many requests",
      '{"error":{"code":3,"message":"Rate limit exceeded"}}',
      429,
      "limit",
    ],
  ])("is %s", async (_, body, status, kind) => {
    const error = await readTradeJson(new Response(body, { status })).catch(
      (e) => e,
    );
    expect(error).toBeInstanceOf(TradeSiteError);
    expect(error).toMatchObject({ kind, status });
  });

  it("keeps the site's own explanation", async () => {
    const body = '{"error":{"code":2,"message":"Unknown item base type"}}';
    await expect(
      readTradeJson(new Response(body, { status: 400 })),
    ).rejects.toThrow("Unknown item base type");
  });
});
