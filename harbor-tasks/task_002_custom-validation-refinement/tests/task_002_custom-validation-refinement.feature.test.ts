import { describe, it, expect } from "vitest";
import { z } from "../../../zod/packages/zod/src/index.js";

describe("Bounded-length and range check helpers with structured custom issue codes", () => {
  it("validates string lengthBetween with custom code and message", () => {
    const schema = z.string().lengthBetween(3, 5, { code: "CUSTOM_STR_LEN", message: "Bad length" });
    expect(schema.safeParse("ab").success).toBe(false);
    const res = schema.safeParse("ab");
    if (!res.success) {
      expect(res.error.issues[0]).toMatchObject({
        message: "Bad length",
        params: { code: "CUSTOM_STR_LEN" },
      });
    }
    expect(schema.safeParse("abcd").success).toBe(true);
  });

  it("validates array lengthBetween with custom code", () => {
    const schema = z.array(z.string()).lengthBetween(1, 2, { code: "CUSTOM_ARR_LEN" });
    expect(schema.safeParse([]).success).toBe(false);
    const res = schema.safeParse([]);
    if (!res.success) {
      expect(res.error.issues[0]).toMatchObject({
        params: { code: "CUSTOM_ARR_LEN" },
      });
    }
    expect(schema.safeParse(["a"]).success).toBe(true);
  });

  it("validates number rangeBetween with custom code", () => {
    const schema = z.number().rangeBetween(10, 20, { code: "CUSTOM_NUM_RANGE" });
    expect(schema.safeParse(5).success).toBe(false);
    const res = schema.safeParse(5);
    if (!res.success) {
      expect(res.error.issues[0]).toMatchObject({
        params: { code: "CUSTOM_NUM_RANGE" },
      });
    }
    expect(schema.safeParse(15).success).toBe(true);
  });
});
