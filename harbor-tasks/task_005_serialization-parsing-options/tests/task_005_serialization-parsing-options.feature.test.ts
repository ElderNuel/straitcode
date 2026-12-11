import { describe, it, expect } from "vitest";
import { z } from "../../../zod/packages/zod/src/index.js";

describe("safeJsonParse feature", () => {
  const schema = z.object({
    name: z.string(),
    age: z.number(),
  });

  it("should successfully parse valid JSON string", () => {
    const jsonString = '{"name":"Alice","age":30}';
    const result = schema.safeJsonParse(jsonString);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ name: "Alice", age: 30 });
    }
  });

  it("should return failure on malformed JSON string without throwing", () => {
    const malformed = '{"name":"Alice",';
    const result = schema.safeJsonParse(malformed);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBeDefined();
    }
  });

  it("should handle non-string inputs normally", () => {
    const obj = { name: "Bob", age: 25 };
    const result = schema.safeJsonParse(obj);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ name: "Bob", age: 25 });
    }
  });
});