# Feature Specification: Object Schema Pick/Omit Preserving Strict/Passthrough

Add helper methods on object schemas (or standalone utility methods / builder extensions) to pick or omit specific keys while fully preserving whether the original schema was `strict()` or `passthrough()` or `strip()`.

## Requirements

1. Extend `ZodObject` with `.pickPreserve(shape)` / `.omitPreserve(shape)` or equivalent enhancements (or `.pick()` / `.omit()` options) such that if an object schema is strict, picking/omitting keys returns a new strict schema; if passthrough, it returns a passthrough schema; if strip, it returns a strip schema.
2. Ensure TypeScript inference correctly infers the resulting object shape and its strict/passthrough status.
3. Integrate cleanly with existing object methods in `zod` v4 source code under `packages/zod/src/`.