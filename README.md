# My Night Shift (NightWatch)

NightWatch is an autonomous, resilient multi-agent night-shift security and quality assurance crew built on the Omega framework. It monitors your repository and SonarQube Cloud metrics, analyzes code issues, maintains persistent memory, generates reports, and recovers seamlessly from interruptions or crashes.

## 3-Agent Architecture

NightWatch coordinates three specialized agents across its shift cycles:

1. **Scout (`src/scout.ts`)**: 
   - Scans local repository files (excluding `.git`, `node_modules`, `runs`, `.omega`, `dist`) for `TODO`, `FIXME`, and `HACK` comments, as well as architectural smells (e.g., overly long files).
   - Fetches live issues and quality metrics from SonarQube Cloud (`src/sonarqube.ts`) to establish baseline quality gate status.

2. **Analyst (`src/analyst.ts`)**: 
   - Takes pending code findings and performs root-cause analysis.
   - Leverages Omega's agent model runner (`runAgent`) and persistent memory store (`FileMemoryStore`) to prevent duplication and retain historical context across cycles.
   - Generates precise root-cause notes and actionable fix suggestions.

3. **Reporter (`src/reporter.ts`)**: 
   - Manages crash recovery checkpointing (`runs/checkpoint.json`), audit logs (`runs/night-shift.log`), and compiles the comprehensive morning report (`runs/morning-report.md`).

---

## Quick Start & Running Commands

### Installation

```bash
npm install
```

### Running the Demo Mode
To run a quick demonstration run of the agent crew:
```bash
npm run demo
```
*(Alias: `npm start`)*

### Running the Night Shift
To run the full night-shift execution loop across multiple cycles with checkpointing and recovery:
```bash
npm run shift
```

---

## Checkpoint Recovery & Resilience

NightWatch incorporates robust fault tolerance and state recovery:
- **Checkpoint persistence (`runs/checkpoint.json`)**: Every step in each cycle (Scout, Analyst, Reporter) atomically persists its state, including cycle number, step progress, processed finding IDs, quality gate status, and findings array.
- **Automatic Resume**: When running `npm run shift` (or the shift runner), if `runs/checkpoint.json` exists from a previous interrupted run, NightWatch automatically detects it, logs a resume message (`RESUMING FROM CHECKPOINT: cycle X, step Y`), and continues precisely where it left off without duplicating completed analysis.
- **Recovery Tracking**: The recovery count (`recoveryCount`) and shift logs (`runs/night-shift.log`) record all resumption events and operational milestones, culminating in a structured audit trail in `runs/morning-report.md`.
