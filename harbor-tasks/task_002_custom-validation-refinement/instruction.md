# Bounded-Length and Range Check Helpers with Structured Custom Issue Codes

Implement bounded-length and range check helper methods on Zod types with configurable structured custom issue codes.

## Requirements
1. Add `.lengthBetween(min, max, options?)` and `.rangeBetween(min, max, options?)` or equivalent builder methods to appropriate schema types (e.g. `ZodString`, `ZodArray`, `ZodNumber`). Specifically, extend string schemas and array schemas to support `.lengthBetween(min, max, { code?: string, message?: string })`, and number schemas to support `.rangeBetween(min, max, { code?: string, message?: string })`.
2. When validation fails against the bounds, the resulting Zod issue must reflect the custom issue code provided in options (or a sensible default structured code if omitted).
3. Ensure integration with existing parsing and safeParse pathways without breaking any current tests.