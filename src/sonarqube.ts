import type { Finding } from "./types.js";

export async function fetchSonarQubeIssuesAndMetrics(projectKey: string): Promise<{ qualityGate: string; issues: Finding[] }> {
  const issues: Finding[] = [];
  let qualityGate = "OK";

  try {
    const url = `https://sonarcloud.io/api/issues/search?projectKeys=${encodeURIComponent(projectKey)}&resolved=false&ps=10`;
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (res.ok) {
      const data = (await res.json()) as any;
      if (data && Array.isArray(data.issues)) {
        for (const issue of data.issues) {
          issues.push({
            id: `sonar-${issue.key}`,
            source: "scout-sonarqube",
            title: issue.message || "SonarQube Issue",
            description: `Component: ${issue.component || projectKey}, Rule: ${issue.rule || "unknown"}`,
            severity: issue.severity?.toLowerCase() === "blocker" || issue.severity?.toLowerCase() === "high" ? "high" : "medium",
            filePath: issue.component,
            line: issue.line || 1,
            status: "pending",
            timestamp: new Date().toISOString()
          });
        }
      }
    }
  } catch (err) {
    // Gracefully handle network errors without crashing
    console.warn("[SonarQube API] Network error or unreachable endpoint (gracefully handled):", err instanceof Error ? err.message : err);
  }

  try {
    const qgUrl = `https://sonarcloud.io/api/qualitygates/project_status?projectKey=${encodeURIComponent(projectKey)}`;
    const res = await fetch(qgUrl, { headers: { Accept: "application/json" } });
    if (res.ok) {
      const data = (await res.json()) as any;
      if (data?.projectStatus?.status) {
        qualityGate = data.projectStatus.status; // OK, ERROR, WARN
      }
    }
  } catch (err) {
    // Gracefully handle network errors
  }

  return { qualityGate, issues };
}
