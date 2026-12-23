import { runShift } from "./shift-runner.js";

const mode = process.argv[2] === "shift" ? "shift" : "demo";

const config = mode === "shift"
  ? {
      mode: "shift" as const,
      totalCycles: 26,
      cycleIntervalMs: 15 * 60 * 1000, // 15 minutes between cycles (6.5 hours total)
      stepPauseMs: 2000
    }
  : {
      mode: "demo" as const,
      totalCycles: 3,
      cycleIntervalMs: 2000, // 2 seconds between cycles for demo
      stepPauseMs: 15 * 1000 // 15 seconds between steps for easy pull-the-plug testing
    };

console.log(`Starting NightWatch in [${mode.toUpperCase()}] mode...`);
runShift(config).catch(err => {
  console.error("NightWatch runtime error:", err);
  process.exit(1);
});
