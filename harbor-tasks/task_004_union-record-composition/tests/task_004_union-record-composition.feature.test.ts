import { describe, it, expect } from "vitest";
import { z } from "../../../zod/packages/zod/src/index.js";

describe("object pickPreserve and omitPreserve", () => {
  it("preserves strict behavior on pickPreserve", () => {
    const schema = z.object({ a: z.string(), b: z.number(), c: z.boolean() }).strict();
    const picked = schema.pickPreserve({ a: true, b: true });
    
    expect(picked.safeParse({ a: "hello", b: 1, c: true }).success).toBe(false);
    expect(picked.safeParse({ a: "hello", b: 1 }).success).toBe(true);
  });

  it("preserves passthrough behavior on omitPreserve", () => {
    const schema = z.object({ a: z.string(), b: z.number() }).passthrough();
    const omitted = schema.omitPreserve({ b: true });

    const res = omitted.safeParse({ a: "hello", extra: 42 });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data).toEqual({ a: "hello", extra: 42 });
    }
  });
});