# Feature Specification: Path-Keyed Issue Summary Helper on ZodError and Validation Results

## Overview
This task adds a deterministic path-keyed issue summary helper named `pathSummary()` (or equivalent properties/methods as specified) to `ZodError` and validation result structures in Zod, making it significantly easier to inspect validation errors indexed by their target field paths without needing manual reduce loops over `error.issues`.

## Requirements
1. Add a method `pathSummary(): Record<string, string[]>`, or a corresponding helper method, on `ZodError` instance (and/or safeParse error objects) that maps each dot-separated (or standard path notation) issue path to an array of error message strings.
2. Ensure deterministic ordering and robust handling of nested paths (e.g., `user.profile.age` or `items.0.name`).
3. Keep all existing `ZodError` properties (`issues`, `format`, `flatten`, etc.) and validation methods completely intact and backward-compatible.
4. Provide thorough verification tests in Vitest.