import { scanLocalFiles } from "./scout.js";
import { fetchSonarQubeIssuesAndMetrics } from "./sonarqube.js";
import { analyzeFinding } from "./analyst.js";
import { ensureRunsDir, loadCheckpoint, saveCheckpoint, appendLog, generateMorningReport, clearCheckpoint } from "./reporter.js";
import type { CheckpointData, Finding, ShiftConfig } from "./types.js";

export async function runShift(config: ShiftConfig): Promise<void> {
  await ensureRunsDir();
  
  let checkpoint = await loadCheckpoint();
  let recoveryCount = checkpoint ? checkpoint.recoveryCount + 1 : 0;
  let shiftStartTime = checkpoint?.shiftStartTime ?? new Date().toISOString();
  let cyclesCompleted = checkpoint?.cyclesCompleted ?? 0;
  let qualityGateStatus = checkpoint?.qualityGateStatus ?? "OK";
  let findings: Finding[] = checkpoint?.findings ?? [];
  let processedFindingIds = new Set<string>(checkpoint?.processedFindingIds ?? []);

  if (checkpoint && checkpoint.cycle <= config.totalCycles && checkpoint.step !== "idle") {
    console.log(`RESUMING FROM CHECKPOINT: cycle ${checkpoint.cycle}, step ${checkpoint.step}`);
    await appendLog(`RESUMING FROM CHECKPOINT: cycle ${checkpoint.cycle}, step ${checkpoint.step}`);
  } else {
    await appendLog(`Starting NightWatch shift in mode: ${config.mode}, total cycles: ${config.totalCycles}`);
  }

  const startCycle = checkpoint ? checkpoint.cycle : 1;

  for (let cycle = startCycle; cycle <= config.totalCycles; cycle++) {
    console.log(`\n=== NightWatch Cycle ${cycle}/${config.totalCycles} starting ===`);
    await appendLog(`Cycle ${cycle} started`);

    // --- STEP 1: SCOUT ---
    if (!checkpoint || checkpoint.cycle > cycle || checkpoint.step === "scout" || checkpoint.step === "idle") {
      console.log(`[Step 1: Scout] Scanning repository & SonarQube Cloud...`);
      const localFindings = await scanLocalFiles(".");
      const sonarqubeResult = await fetchSonarQubeIssuesAndMetrics("Aditya-180_my-night-shift");
      qualityGateStatus = sonarqubeResult.qualityGate;

      const combined = [...localFindings, ...sonarqubeResult.issues];
      for (const f of combined) {
        if (!findings.some(existing => existing.id === f.id)) {
          findings.push(f);
        }
      }

      await saveCheckpoint({
        cycle,
        step: "scout",
        processedFindingIds: Array.from(processedFindingIds),
        recoveryCount,
        shiftStartTime,
        cyclesCompleted,
        qualityGateStatus,
        findings
      });

      await appendLog(`Scout step completed. Found ${findings.length} total items.`);
      if (config.stepPauseMs > 0) await new Promise(r => setTimeout(r, config.stepPauseMs));
    }

    // --- STEP 2: ANALYST ---
    if (!checkpoint || checkpoint.cycle > cycle || checkpoint.step === "scout" || checkpoint.step === "analyst") {
      console.log(`[Step 2: Analyst] Picking 1 pending finding for root-cause analysis...`);
      const pendingFinding = findings.find(f => f.status === "pending" && !processedFindingIds.has(f.id));
      
      if (pendingFinding) {
        console.log(`Analyzing finding: ${pendingFinding.id} - ${pendingFinding.title}`);
        const analyzed = await analyzeFinding(pendingFinding);
        const idx = findings.findIndex(f => f.id === analyzed.id);
        if (idx !== -1) {
          findings[idx] = analyzed;
        }
        processedFindingIds.add(pendingFinding.id);
        await appendLog(`Analyst analyzed finding ${pendingFinding.id}`);
      } else {
        console.log(`No new pending findings to analyze in this cycle.`);
        await appendLog(`Analyst skipped: no pending findings.`);
      }

      await saveCheckpoint({
        cycle,
        step: "analyst",
        processedFindingIds: Array.from(processedFindingIds),
        recoveryCount,
        shiftStartTime,
        cyclesCompleted,
        qualityGateStatus,
        findings
      });

      if (config.stepPauseMs > 0) await new Promise(r => setTimeout(r, config.stepPauseMs));
    }

    // --- STEP 3: REPORTER ---
    console.log(`[Step 3: Reporter] Generating logs and morning report...`);
    cyclesCompleted++;
    const currentCheckpointData: CheckpointData = {
      cycle,
      step: "reporter",
      processedFindingIds: Array.from(processedFindingIds),
      recoveryCount,
      shiftStartTime,
      cyclesCompleted,
      qualityGateStatus,
      findings
    };

    await saveCheckpoint(currentCheckpointData);
    await generateMorningReport(currentCheckpointData);
    await appendLog(`Reporter completed cycle ${cycle}. Quality Gate: ${qualityGateStatus}`);

    // Mark cycle end checkpoint as idle for next cycle
    await saveCheckpoint({
      ...currentCheckpointData,
      step: "idle"
    });

    console.log(`=== NightWatch Cycle ${cycle} finished successfully ===`);

    // Reset checkpoint local variable so subsequent cycles run fully
    checkpoint = null;

    if (cycle < config.totalCycles && config.cycleIntervalMs > 0) {
      console.log(`Sleeping for ${config.cycleIntervalMs / 1000} seconds before next cycle...\n`);
      await new Promise(r => setTimeout(r, config.cycleIntervalMs));
    }
  }

  console.log(`\n🎉 NightWatch Shift Completed Successfully! Summary written to runs/morning-report.md`);
  await appendLog(`NightWatch shift completed successfully.`);
}
