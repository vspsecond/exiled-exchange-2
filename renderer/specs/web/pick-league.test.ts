import { describe, expect, it } from "vitest";
import { pickLeague } from "@/web/background/Leagues";

const list = (...ids: string[]) => ids.map((id) => ({ id }));

// A wrong pick shows the prices of another league without any error.
describe("pickLeague", () => {
  const leagues = list("Standard", "Hardcore", "HC New", "New", "My (PL123)");

  it("finds the challenge league in any place", () => {
    expect(pickLeague(leagues, "Old")?.id).toBe("New");
    expect(pickLeague(list("New", "HC New", "Standard"), undefined)?.id).toBe(
      "New",
    );
  });

  it("stays in hardcore", () => {
    expect(pickLeague(leagues, "HC Old")?.id).toBe("HC New");
    expect(pickLeague(list("Standard", "Hardcore"), "HC Old")?.id).toBe(
      "Hardcore",
    );
  });

  it("falls back to Standard between leagues", () => {
    expect(
      pickLeague(list("Hardcore", "Standard", "My (PL123)"), "Old")?.id,
    ).toBe("Standard");
    expect(pickLeague([], "Old")).toBeUndefined();
  });
});
