# Technical Explanation — StraitCode (Track 1: Coding Task Factory)

## 1. System Architecture & Pipeline Workflow

StraitCode is organized into four modular stages implemented in TypeScript (`src/`):

1. **Repository Scanner (`src/scanner.ts`):**
   - Clones or inspects `colinhacks/zod` at a fixed 40-character commit SHA (`base_commit`) without mutating upstream source files in place.
   - Extracts real file paths (such as `packages/zod/src/v3/types.ts`), package manifests, and key TypeScript definitions so downstream prompts are grounded in the actual repository layout.
2. **Structured Task Generator (`src/generator.ts`):**
   - Uses `@google/genai` with strict JSON Schema enforcement (`responseMimeType: "application/json"`) and exponential-backoff retry logic to generate deterministic, self-contained feature specifications, unified `git diff` reference patches, Vitest feature test suites, and `fail_to_pass` / `pass_to_pass` test manifests.
   - Explicitly enforces grounding rules so generated patches only target existing repository paths (`packages/zod/src/v3/...`) and implement **new features** rather than bug fixes.
3. **Harbor v0.25.x Packager (`src/packager.ts`):**
   - Materializes each task into a Harbor-compliant directory layout:
     - `task.toml` (`version = "1.0"`, `harbor_version = "0.25.x"`, pinned `base_commit`, `2` CPUs, `4096 MB` RAM, `300s` agent/verifier timeouts).
     - `environment/Dockerfile` based on `node:22-bookworm`, installing `git`, `pnpm`, and a `bun`/`nub` shim compatible with Zod's workspace scripts, checking out `base_commit`, and running `pnpm build` at image build time.
     - `instruction.md` containing only the feature specification (with zero leakage of the reference patch or hidden test implementation).
     - `solution/changes.patch` and `tests/` (`*.feature.test.ts`, `fail_to_pass.json`, `pass_to_pass.json`, and verifier script).
4. **Automated Harbor Verifier (`src/validator.ts`):**
   - Spawns `harbor run -p <taskDir> -a <agent> -k 1 -o <outDir> --no-delete -y` sequentially for `nop` and `oracle`.
   - Recursively locates Harbor's `result.json` output, extracts the numeric reward across Harbor's metric formats (`reward`, `evals.*.metrics[0].mean`, or `reward_stats.reward`), and verifies:
     - **`nop` agent:** `exitCode === 0` and `reward === 0` (confirming the new feature tests fail on the unmodified baseline repository).
     - **`oracle` agent:** `exitCode === 0` and `reward >= 1` (confirming `solution/changes.patch` applies cleanly and passes both new feature tests and existing regression tests).

---

## 2. Core Design Decisions & Assumptions

- **Feature-First Benchmark Design (Non-Bug-Fix):** Every variation prompt explicitly instructs the generator to design additive, backwards-compatible API methods or helpers on Zod schemas/errors rather than fixing defects, ensuring baseline test suites pass 100% prior to applying `solution/changes.patch`.
- **Immutable Upstream Repository:** Cloned repository files are never altered locally during generation; all reference changes are encapsulated strictly inside `solution/changes.patch` and applied inside ephemeral Harbor Docker containers.
- **Offline-Safe Verification:** All generated Vitest test suites execute deterministically in-memory without external network calls, API keys, or filesystem side effects outside the workspace.
- **Deterministic Build Reproducibility:** `environment/Dockerfile` strips conflicting `packageManager` version constraints, configures `pnpm` network retry timeouts (`fetch-retries 5`), and builds the monorepo during `docker build` so container startup during evaluation is fast and deterministic.

---

## 3. Task Variation Strategy

To guarantee five substantively different tasks rather than cosmetic prompt variations, StraitCode parameterizes generation across five orthogonal subsystems of `colinhacks/zod` with distinct deterministic seeds (`1001`–`1005`):

1. **`task_001_schema-transformation` (Seed `1001`):** Extends `ZodString` check pipelines (`ZodStringCheck` and `ZodString.prototype._parse`) with pre-validation string transformation/whitespace normalization helpers that compose with downstream checks (`.min()`, `.max()`, `.regex()`).
2. **`task_002_custom-validation-refinement` (Seed `1002`):** Adds bounded-length/range check helpers emitting structured `ZodIssue` entries with custom metadata.
3. **`task_003_error-formatting-metadata` (Seed `1003`):** Extends `ZodError` with a deterministic path-keyed issue summary helper without breaking `.format()` or `.flatten()`.
4. **`task_004_union-record-composition` (Seed `1004`):** Adds safe object schema key-projection helpers that preserve `unknownKeys` (`strip`, `strict`, `passthrough`) semantics.
5. **`task_005_serialization-parsing-options` (Seed `1005`):** Adds a structured, non-throwing JSON pre-parsing helper that distinguishes malformed JSON syntax errors from schema validation failures.

---

## 4. Validation Evidence & Troubleshooting Notes

Validation artifacts are stored under `validation-evidence/<task_id>/`:
- `nop.log` & `nop/**/result.json` — Captures baseline execution where existing Zod tests pass and the newly introduced feature tests fail (`reward = 0.0`).
- `oracle.log` & `oracle/**/result.json` — Captures reference patch execution where `git apply` applies `solution/changes.patch`, the project rebuilds, and all feature + regression tests pass (`reward = 1.0`).

### Environmental Fixes Documented During Verification
1. **Path Grounding in Unified Diffs:** Initial LLM generations guessed legacy single-package paths (`packages/zod/src/types/string.ts`). Updating `src/generator.ts` to inject actual repository file paths (`packages/zod/src/v3/types.ts`) and omitting synthetic `index` blob hashes in `changes.patch` resolved `git apply` failures inside the container.
2. **Docker Desktop DNS Resolution on Windows:** During local Harbor runs, Docker BuildKit encountered host DNS lookup failures (`lookup auth.docker.io: no such host` / `lookup production.cloudfront.docker.com: no such host`). Configuring explicit DNS resolvers (`"dns": ["8.8.8.8", "1.1.1.1"]`) in Docker Engine settings and pre-pulling `node:22-bookworm` resolved container build failures.
3. **Workspace TypeScript Isolation:** Excluded `zod/`, `harbor-tasks/`, and `.venv/` in `tsconfig.json` so outer workspace type-checking (`tsc`) cleanly validates `src/` without attempting to resolve uninstalled dependencies inside the nested `zod` clone or container-only Vitest test files.

---

## 5. Reused Components & Explicit AI / Tool Disclosures

### Reused Open-Source Components
- **Harbor Framework (`v0.25.x`):** Task specification format (`task.toml`), Docker Compose environment orchestration, and `nop`/`oracle` evaluation harness.
- **`colinhacks/zod`:** Target TypeScript validation library used as the subject repository for feature task generation.
- **`@google/genai` SDK:** Official Google GenAI TypeScript SDK used for structured schema-constrained generation.

### Explicit Disclosure of AI Models & Coding Tools Used
- **Task Generation Models (Runtime Pipeline):**
  - `gemini-3.8-flash` (primary model used in `src/generator.ts` via `@google/genai` structured JSON output)
  - `gemini-3.5-flash-lite` (configured fallback model in `callGeminiWithRetry`)
- **Development & Debugging Assistants:**
  - **Google Gemini (Web):** Used to assist with designing the TypeScript pipeline architecture, debugging Harbor `result.json` reward parsing, resolving Docker Desktop DNS/build issues, and drafting documentation.
  - **VS Code / GitHub Copilot:** Used as the local IDE environment for inspecting TypeScript diagnostics and terminal execution.