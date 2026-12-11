# StraitCode — Track 1: Automated Coding Task Factory (Harbor v0.25.x)

StraitCode is an automated, reproducible benchmark task factory built for **Track 1 (Coding Task Factory)** of the **Innodata AI Hackathon**. Given a target open-source repository (`colinhacks/zod`) pinned to an immutable 40-character base commit SHA, StraitCode inspects repository structure, generates five substantively distinct feature-engineering benchmark tasks in Harbor `0.25.x` format, and validates every task end-to-end inside isolated Docker containers using Harbor's `nop` (baseline) and `oracle` (reference patch) agents. It uses the Google Gemini API to generate the five distinct feature-development tasks, packages each task with a reference patch and Vitest verifier, and runs the Harbor `nop` and `oracle` validation matrix.

This repository follows the **Innodata AI Hackathon Track 1: Coding Task Factory** specification: the submitted task packages must be realistic feature additions, begin at a clean stable Zod commit, remain reproducible, and pass both the baseline and oracle validation controls.

- **Walkthrough Demo Video:** `<REPLACE_WITH_YOUR_DEMO_VIDEO_URL>`
- **Target Benchmark Repository:** `https://github.com/colinhacks/zod`
- **Sample Base Commit:** `9758cb66f47e82328f80ca59974dad0707f9ed48`
- **Harbor Compatibility:** `v0.25.x`

---

## Five Generated Task Variations

| Task ID                                  | Seed   | Feature Area                    | Summary of Feature Specification                                                                                                    |
| :--------------------------------------- | :----- | :------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------- |
| `task_001_schema-transformation`         | `1001` | Schema Transformation           | Adds pre-validation string normalization/whitespace-collapsing helpers on `ZodString` without altering existing parse semantics.    |
| `task_002_custom-validation-refinement`  | `1002` | Custom Validation & Refinement  | Introduces bounded-length/range check helpers emitting structured custom validation issue codes.                                    |
| `task_003_error-formatting-metadata`     | `1003` | Error Formatting & Metadata     | Adds a deterministic path-keyed issue summary helper on `ZodError` while preserving existing formatting APIs (`format`, `flatten`). |
| `task_004_union-record-composition`      | `1004` | Union & Record Composition      | Adds safe key-selection/omission helpers on object schemas while preserving `strict` and `passthrough` unknown-key modes.           |
| `task_005_serialization-parsing-options` | `1005` | Serialization & Parsing Options | Adds a non-throwing JSON-string pre-parse helper returning structured parse outcomes on malformed JSON inputs.                      |

---

## Project & Task Package Structure

```text
straitcode/
├── src/
│   ├── cli.ts                  # CLI entrypoint for scanning, generating, packaging, and validating tasks
│   ├── scanner.ts              # Clones/inspects target repository layout and extracts Zod source context
│   ├── generator.ts            # Structured LLM task synthesis across 5 distinct feature categories
│   ├── packager.ts             # Emits Harbor v0.25.x directory layout, Dockerfiles, patches, and test suites
│   ├── validator.ts            # Executes Harbor `nop` and `oracle` validation runs and parses `result.json`
│   ├── run-validate.ts         # Standalone single-task validation runner
│   └── types.ts                # Shared TypeScript interfaces for task packages and validation outcomes
├── harbor-tasks/               # 5 generated and validated Harbor v0.25.x task packages
│   └── task_NNN_category/
│       ├── task.toml           # Harbor and repository metadata (40-char base commit)
│       ├── instruction.md      # Complete task statement visible to the solver
│       ├── environment/
│       │   └── Dockerfile      # Clones Zod at the selected base commit
│       ├── solution/
│       │   ├── changes.patch   # Reference unified git diff implementation
│       │   └── solve.sh        # Applies the patch and builds Zod
│       └── tests/
│           ├── test.sh         # Feature-test and regression-test runner
│           ├── fail_to_pass.json
│           ├── pass_to_pass.json
│           └── *.feature.test.ts
├── validation-evidence/        # Execution logs and Harbor `result.json` outputs for `nop` and `oracle` runs
├── zod/                        # Local Zod source checkout in this workspace
├── .env.example                # Required environment variables template
├── package.json                # Node.js dependencies and npm scripts
├── tsconfig.json               # TypeScript compiler configuration
├── README.md                   # Setup, usage, and submission overview
└── TECHNICAL_EXPLANATION.md    # Design decisions, assumptions, variation strategy, and tool disclosures
```

---

## Prerequisites

1. **Node.js `>= 20` (tested on Node 22)** and **npm**
2. **Python `>= 3.11`** with **Harbor CLI (`0.25.x`)** installed and available on `PATH`:
   ```powershell
   py -m pip install "harbor==0.25.*"
   harbor --help
   harbor --version
   ```
3. **Docker Desktop / Docker Engine** running locally before generating or executing Harbor validation tasks (with reliable DNS configured, e.g., `8.8.8.8` / `1.1.1.1`). Pre-pulling the base image is recommended:
   ```powershell
   docker pull node:22-bookworm
   ```
4. **Google Gemini API Key** (`GEMINI_API_KEY`) for task generation.

---

## Setup & Installation

1. **Clone the repository and install dependencies from the StraitCode project root:**

   ```powershell
   git clone https://github.com/ElderNuel/straitcode.git
   cd straitcode
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` in the project root and add your Gemini API key (keep API keys out of source files and task packages):

   ```powershell
   Copy-Item .env.example .env
   ```

   ```env
   GEMINI_API_KEY=your_api_key_here
   TARGET_REPO_URL=https://github.com/colinhacks/zod.git
   TARGET_BASE_COMMIT=9758cb66f47e82328f80ca59974dad0707f9ed48
   ```

3. **Zod repository:**
   StraitCode is configured for Zod and records the full 40-character base commit in each `task.toml`. The local Zod checkout is expected at `./zod` in this workspace (`9758cb66f47e82328f80ca59974dad0707f9ed48`), or another valid, stable commit with passing baseline tests may be supplied.

---

## Running the Pipeline

All commands below assume the PowerShell working directory is the StraitCode root.

### 1. Generate All 5 Harbor Tasks

Runs the repository scanner, synthesizes the 5 distinct feature tasks via structured Gemini outputs, and writes complete Harbor `0.25.x` packages into `harbor-tasks/`:

```powershell
npm run generate -- zod 9758cb66f47e82328f80ca59974dad0707f9ed48
```

Or via `tsx`:

```powershell
npx tsx src/cli.ts generate
```

Argument and flag behavior:

- `zod` is the local Zod repository path.
- The final argument is the full 40-character base commit.
- Existing packaged tasks are skipped.
- `--force` removes and regenerates the task directory set:
  ```powershell
  npm run generate -- zod 9758cb66f47e82328f80ca59974dad0707f9ed48 --force
  ```

### 2. Validate Tasks with Harbor (`nop` & `oracle`)

Validates generated tasks by running Harbor's `nop` agent (baseline) and `oracle` agent (reference patch) for every directory in `harbor-tasks/`, writing logs and Harbor `result.json` artifacts to `validation-evidence/<task-id>/`:

```powershell
npm run validate
```

Or validate a single task (for example, `task_001_schema-transformation`):

```powershell
npx tsx src/run-validate.ts
```

### 3. Generate and Validate in One Command

Scans Zod, generates missing tasks, and validates all packaged tasks in a single run:

```powershell
npm run pipeline -- zod 9758cb66f47e82328f80ca59974dad0707f9ed48
```

---

## Harbor Validation Matrix

Each task must satisfy both sides of the validation matrix:

- **Negative control (`nop` — no implementation):** The feature test must fail while existing Zod regression tests continue to pass.
  ```powershell
  harbor run -p ".\harbor-tasks\task_001_schema-transformation" -a nop -k 1 -o ".\validation-evidence\task_001_schema-transformation\nop" --no-delete -y
  ```
- **Positive control (`oracle` — reference implementation):** The reference patch, feature tests, and regression tests must pass.
  ```powershell
  harbor run -p ".\harbor-tasks\task_001_schema-transformation" -a oracle -k 1 -o ".\validation-evidence\task_001_schema-transformation\oracle" --no-delete -y
  ```

Expected validator criteria:

- `nop`: Harbor exit code `0` and reward `0` (`0.0`)
- `oracle`: Harbor exit code `0` and reward at least `1` (`1.0`)

Repeat `-p` with each task directory to validate every package.

---

## Testing & Verification Sequence

### Type-check the pipeline

```powershell
npm exec tsc -- --noEmit
```

### Run the five local Harbor feature tests

```powershell
npm test
```

Explicit Harbor-only alias:

```powershell
npm run test:harbor
```

### Run and build the Zod test suite

```powershell
Set-Location ".\zod"
npm test
npm run build
Set-Location ".."
```

### Full final verification sequence

```powershell
npm exec tsc -- --noEmit
npm test

Set-Location ".\zod"
npm test
npm run build
Set-Location ".."
```

---

## Validation Evidence & Quality Rules

For each task, `validation-evidence/<task-id>/` contains:

- `nop.log`
- `oracle.log`
- Harbor result directories (`result.json`) under `nop/` and `oracle/`

Use these logs to inspect reward values, test failures, build failures, and environmental crashes.

Generated tasks follow these quality and repeatability rules:

- Add new behavior rather than fix an existing bug.
- Differ substantively across all five variations.
- Include a clear instruction visible only to the solver.
- Contain a valid unified git patch.
- Fail against the unchanged base commit (`nop`), pass with the reference implementation (`oracle`), and preserve the existing Zod regression suite.
- Avoid external network calls, secrets, and credentials during test execution.

The automated Harbor matrix is the primary quality gate; mutation testing and manual review are recommended before final submission.

---

## AI Models & Tools Disclosure

In compliance with hackathon disclosure rules, all AI models, coding assistants, and frameworks used to build and verify this submission are documented in detail in [`TECHNICAL_EXPLANATION.md`](./TECHNICAL_EXPLANATION.md).
