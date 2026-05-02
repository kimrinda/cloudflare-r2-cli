import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

export async function saveUploadReport(reportDir, report) {
  await mkdir(reportDir, { recursive: true });

  const reportPath = join(reportDir, `upload-report-${createTimestamp()}.json`);
  await writeFile(reportPath, JSON.stringify(report, null, 2), "utf8");

  return reportPath;
}

function createTimestamp() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}
