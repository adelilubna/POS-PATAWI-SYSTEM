import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export async function writeSummary(result, settings, wallDurationMs) {
  const failedToRun = result.status === "failed";
  const summary = {
    runId: settings.runId,
    suite: settings.suite,
    scope: "foundation-only",
    plannedApplicationCases: 100,
    applicationCasesExecuted: 0,
    status: failedToRun ? "SETUP_ERROR" : result.totalFailed ? "FAILED" : "PASSED",
    foundation: {
      total: result.totalTests ?? 0,
      passed: result.totalPassed ?? 0,
      failed: result.totalFailed ?? 0,
      pending: result.totalPending ?? 0,
      skipped: result.totalSkipped ?? 0,
    },
    testDurationMs: result.totalDuration ?? 0,
    wallDurationMs,
    browser: result.browserName ?? null,
    cypressVersion: result.cypressVersion ?? null,
    error: failedToRun ? result.message : null,
    cases: (result.runs ?? []).flatMap((run) => (run.tests ?? []).map((test) => ({
      title: test.title.join(" > "),
      state: test.state,
      durationMs: test.duration ?? null,
    }))),
    screenshots: (result.runs ?? []).flatMap((run) => (run.screenshots ?? []).map((shot) => path.relative(settings.outputRoot, shot.path))),
  };
  const executed = summary.foundation.passed + summary.foundation.failed;
  summary.foundation.passRate = executed ? Number((summary.foundation.passed / executed * 100).toFixed(2)) : null;
  await mkdir(settings.outputRoot, { recursive: true });
  await writeFile(path.join(settings.outputRoot, "summary.json"), JSON.stringify(summary, null, 2) + "\n");
  const csvCell = (value) => `"${String(value).replaceAll('"', '""')}"`;
  const rows = [["scope", "scenario", "state", "duration_ms"], ...summary.cases.map((item) => ["foundation", item.title, item.state, item.durationMs])];
  await writeFile(path.join(settings.outputRoot, "cases.csv"), rows.map((row) => row.map(csvCell).join(",")).join("\n") + "\n");
  return summary;
}
