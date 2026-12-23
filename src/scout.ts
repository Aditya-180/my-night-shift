import fs from "node:fs/promises";
import path from "node:path";
import type { Finding } from "./types.js";

const EXCLUDED_DIRS = new Set(["node_modules", ".git", "runs", "dist", ".omega"]);

export async function scanLocalFiles(dir: string = "."): Promise<Finding[]> {
  const findings: Finding[] = [];
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!EXCLUDED_DIRS.has(entry.name)) {
          const subFindings = await scanLocalFiles(fullPath);
          findings.push(...subFindings);
        }
      } else if (entry.isFile() && /\.(ts|js|md|json)$/i.test(entry.name)) {
        if (fullPath.includes("runs/") || fullPath.includes("node_modules/")) continue;
        try {
          const content = await fs.readFile(fullPath, "utf-8");
          const lines = content.split(/\r?\n/);
          for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (/\b(TODO|FIXME|HACK)\b/i.test(line)) {
              const id = `todo-${path.basename(fullPath)}-${i + 1}-${line.trim().slice(0, 15)}`;
              findings.push({
                id,
                source: "scout-todo",
                title: line.trim(),
                description: `Found TODO/FIXME comment in ${fullPath} at line ${i + 1}`,
                severity: line.includes("FIXME") ? "high" : "low",
                filePath: fullPath,
                line: i + 1,
                status: "pending",
                timestamp: new Date().toISOString()
              });
            }
          }
          // Check for long functions or missing doc
          if (lines.length > 250 && !content.includes("architecture")) {
            findings.push({
              id: `longfile-${path.basename(fullPath)}`,
              source: "scout-todo",
              title: `File ${fullPath} is long (${lines.length} lines)`,
              description: "Consider modularizing or adding documentation.",
              severity: "medium",
              filePath: fullPath,
              status: "pending",
              timestamp: new Date().toISOString()
            });
          }
        } catch {
          // unreadable file
        }
      }
    }
  } catch {
    // directory read error
  }
  return findings;
}
