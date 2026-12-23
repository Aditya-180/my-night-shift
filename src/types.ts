import fs from "node:fs/promises";
import path from "node:path";

export interface Finding {
  id: string;
  source: "scout-todo" | "scout-sonarqube" | "analyst";
  title: string;
  description: string;
  severity: "low" | "medium" | "high";
  filePath?: string;
  line?: number;
  rootCause?: string;
  fixSuggestion?: string;
  status: "pending" | "analyzed" | "reported";
  timestamp: string;
}

export interface CheckpointData {
  cycle: number;
  step: "scout" | "analyst" | "reporter" | "idle";
  processedFindingIds: string[];
  recoveryCount: number;
  shiftStartTime: string;
  cyclesCompleted: number;
  qualityGateStatus: string;
  findings: Finding[];
}

export interface ShiftConfig {
  mode: "demo" | "shift";
  totalCycles: number;
  cycleIntervalMs: number;
  stepPauseMs: number;
}
