import { describe, it, expect } from "vitest";
import { z } from "../../../zod/packages/zod/src/index.js";

describe("string transformation helpers", () => {
  it("should trim leading and trailing whitespace with .trim()", () => {
    const schema = z.string().trim();
    expect(schema.parse("  hello world  ")).toBe("hello world");
  });

  it("should collapse internal and outer whitespace with .collapseWhitespace()", () => {
    const schema = z.string().collapseWhitespace();
    expect(schema.parse("  hello    world\n\ttests  ")).toBe("hello world tests");
  });

  it("should chain with subsequent string validations", () => {
    const schema = z.string().collapseWhitespace().min(5);
    expect(schema.parse("  hi   there  ")).toBe("hi there");
    expect(() => schema.parse("  a   b  ")).toThrow();
  });
});