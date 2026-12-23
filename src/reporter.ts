import fs from "node:fs/promises";
import path from "node:path";
import type { CheckpointData } from "./types.js";

const CHECKPOINT_FILE = "runs/checkpoint.json";
const LOG_FILE = "runs/night-shift.log";
const REPORT_FILE = "runs/morning-report.md";

export async function ensureRunsDir(): Promise<void> {
  await fs.mkdir("runs", { recursive: true });
}

export async function saveCheckpoint(data: CheckpointData): Promise<void> {
  await ensureRunsDir();
  await fs.writeFile(CHECKPOINT_FILE, JSON.stringify(data, null, 2), "utf-8");
}

export async function loadCheckpoint(): Promise<CheckpointData | null> {
  try {
    const raw = await fs.readFile(CHECKPOINT_FILE, "utf-8");
    return JSON.parse(raw) as CheckpointData;
  } catch {
    return null;
  }
}

export async function clearCheckpoint(): Promise<void> {
  try {
    await fs.unlink(CHECKPOINT_FILE);
  } catch {
    // ignore
  }
}

export async function appendLog(message: string): Promise<void> {
  await ensureRunsDir();
  const timestamp = new Date().toISOString();
  const line = `[${timestamp}] ${message}\n`;
  await fs.appendFile(LOG_FILE, line, "utf-8");
}

export async function generateMorningReport(data: CheckpointData): Promise<void> {
  await ensureRunsDir();
  const endTime = new Date().toISOString();
  const analyzedFindings = data.findings.filter(f => f.status === "analyzed" || f.status === "reported");

  let report = `# NightWatch Morning Report 🌙\n\n`;
  report += `- **Shift Start Time:** ${data.shiftStartTime}\n`;
  report += `- **Shift End Time:** ${endTime}\n`;
  report += `- **Cycles Completed:** ${data.cyclesCompleted}\n`;
  report += `- **SonarQube Quality Gate Status:** \`${data.qualityGateStatus}\`\n`;
  report += `- **Crash-Recovery Count:** ${data.recoveryCount}\n`;
  report += `- **Total Findings Tracked:** ${data.findings.length} (${analyzedFindings.length} analyzed)\n\n`;

  report += `## 📋 Findings & Root-Cause Analysis Table\n\n`;
  report += `| ID | Source | Severity | Title / Location | Status |\n`;
  report += `|---|---|---|---|---|\n`;

  for (const f of data.findings) {
    const loc = f.filePath ? `${f.filePath}:${f.line ?? 1}` : "Global";
    report += `| \`${f.id}\` | ${f.source} | **${f.severity}** | ${f.title} (${loc}) | ${f.status} |\n`;
  }

  report += `\n## 🛠️ Suggested Fixes & Analyst Notes\n\n`;
  if (analyzedFindings.length === 0) {
    report += `*No findings analyzed yet in this shift.* spasms or clean build state.\n`;
  } else {
    for (const f of analyzedFindings) {
      report += `### Finding: \`${f.id}\`\n`;
      report += `- **Description:** ${f.description}\n`;
      report += `- **Root Cause:** ${f.rootCause ?? "N/A"}\n`;
      report += `- **Actionable Fix:** ${f.fixSuggestion ?? "N/A"}\n\n`;
    }
  }

  report += `\n--- *Generated automatically by NightWatch Omega Crew* ---\n`;
  await fs.writeFile(REPORT_FILE, report, "utf-8");
}
