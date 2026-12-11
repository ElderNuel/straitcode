import { describe, it, expect } from "vitest";
import { z } from "../../../zod/packages/zod/src/index.js";

describe("pathSummary feature", () => {
  it("should summarize issues by dot-separated path deterministically", () => {
    const schema = z.object({
      username: z.string().min(3),
      profile: z.object({
        age: z.number().min(18),
      }),
      tags: z.array(z.string()),
    });

    const result = schema.safeParse({
      username: "ab",
      profile: { age: 16 },
      tags: [123],
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const summary = result.error.pathSummary();
      expect(summary).toHaveProperty("username");
      expect(summary).toHaveProperty("profile.age");
      expect(summary).toHaveProperty("tags.0");
      expect(Array.isArray(summary.username)).toBe(true);
      expect(summary.username.length).toBeGreaterThan(0);
    }
  });
});