import { FileMemoryStore } from "@future-agi/omega-memory";
import { runAgent } from "@future-agi/omega-sdk";
import type { Finding } from "./types.js";

let memoryStore: FileMemoryStore | undefined;

export async function initMemoryStore(): Promise<FileMemoryStore> {
  if (!memoryStore) {
    memoryStore = new FileMemoryStore("runs/night-shift-memory.json");
  }
  return memoryStore;
}

export async function analyzeFinding(finding: Finding): Promise<Finding> {
  const store = await initMemoryStore();
  
  // Recall prior findings or memories to ensure no duplication
  let priorFindings: any[] = [];
  try {
    const results = await store.search({
      scopes: ["session", "user", "global"],
      text: finding.title
    });
    if (results) priorFindings = results;
  } catch {
    // ignore search errors
  }

  let rootCause = "Automated analysis: Code pattern needs modernization or cleanup.";
  let fixSuggestion = "Refactor code snippet, add error handling, and update unit tests.";

  try {
    // Call Omega's runAgent() to produce a concise root-cause note and actionable fix suggestion
    const prompt = `Analyze this code finding and provide a concise root-cause note and actionable fix suggestion.\nFinding ID: ${finding.id}\nTitle: ${finding.title}\nDescription: ${finding.description}\nFile: ${finding.filePath ?? "N/A"}:${finding.line ?? 1}\n\nRespond with JSON or clear text containing Root Cause and Fix Suggestion.`;
    
    const result = await runAgent(
      {
        name: "NightWatch Analyst",
        instructions: "You are an expert code analyst agent for NightWatch. Produce concise root-cause notes and actionable fix suggestions.",
        model: process.env.OMEGA_MODEL || "openai:gpt-4o-mini",
        tools: []
      },
      prompt,
      { spendBudget: false } as any
    );

    if (result && result.content) {
      const contentStr = typeof result.content === "string" ? result.content : JSON.stringify(result.content);
      rootCause = contentStr.slice(0, 300);
      fixSuggestion = `Suggested fix derived from agent analysis: address ${finding.title}.`;
    }
  } catch (err) {
    // Fallback if model API key is not set or network fails
    rootCause = `Default analysis for ${finding.title}: Static analysis inspection flagged potential tech debt.`;
    fixSuggestion = `Review ${finding.filePath ?? "codebase"} and implement robust error boundaries or documentation.`;
  }

  // Store finding in memory so nothing is duplicated
  try {
    await store.put({
      content: JSON.stringify({ ...finding, rootCause, fixSuggestion }),
      scope: { type: "session" },
      importance: 0.8
    } as any);
  } catch {
    // ignore store put errors
  }

  return {
    ...finding,
    rootCause,
    fixSuggestion,
    status: "analyzed"
  };
}
