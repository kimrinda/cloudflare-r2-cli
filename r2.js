#!/usr/bin/env node

import argparse from "argparse";
import chalk from "chalk";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { collectUploadItems } from "./lib/collect-files.js";
import { loadUploaderConfig } from "./lib/config.js";
import { ProgressBar } from "./lib/progress-bar.js";
import { saveUploadReport } from "./lib/report.js";
import { createR2Client, uploadItems } from "./lib/uploader.js";

const { ArgumentParser } = argparse;
const cliRoot = dirname(fileURLToPath(import.meta.url));

async function main() {
  const parser = createParser();

  if (process.argv.length <= 2) {
    parser.print_help();
    return;
  }

  const args = parser.parse_args();

  const config = loadUploaderConfig(cliRoot, {
    uploadPath: args.uploadPath,
    bucketName: args.bucketName,
    prefix: args.prefix,
    concurrency: args.concurrency,
    reportDir: args.reportDir,
    endpoint: args.endpoint,
  });

  const source = await collectUploadItems(config.uploadPath);
  const totalBytes = source.items.reduce((sum, item) => sum + item.size, 0);

  console.log(chalk.bold.cyan("Cloudflare R2 Uploader"));
  printField(chalk, "Source", source.sourcePath);
  printField(chalk, "Type", source.sourceType);
  printField(chalk, "Bucket", config.bucketName);
  printField(chalk, "Prefix", config.prefix || "(root)");
  printField(chalk, "Files", String(source.items.length));
  printField(chalk, "Size", formatBytes(totalBytes));
  printField(chalk, "Endpoint", config.endpoint);
  printField(chalk, "Concurrency", String(config.concurrency));
  printField(chalk, "Report Dir", config.reportDir);
  console.log(chalk.cyan("Starting upload..."));

  const progress = new ProgressBar(source.items.length);
  const client = createR2Client(config);
  const startedAt = new Date().toISOString();

  const { summary, results } = await uploadItems({
    client,
    bucketName: config.bucketName,
    prefix: config.prefix,
    items: source.items,
    concurrency: config.concurrency,
    progress,
  });

  const completedAt = new Date().toISOString();
  const reportPath = await saveUploadReport(config.reportDir, {
    startedAt,
    completedAt,
    source: {
      input: config.uploadPath,
      resolvedPath: source.sourcePath,
      type: source.sourceType,
    },
    destination: {
      bucketName: config.bucketName,
      endpoint: config.endpoint,
      prefix: config.prefix,
    },
    summary,
    files: results,
  });

  const statusColor = summary.failed > 0 ? chalk.yellow : chalk.green;

  console.log(statusColor.bold("Upload finished"));
  printField(chalk, "Uploaded", chalk.green(String(summary.uploaded)));
  printField(
    chalk,
    "Failed",
    summary.failed > 0 ? chalk.red(String(summary.failed)) : chalk.dim("0"),
  );
  printField(chalk, "Duration", formatDuration(summary.durationMs));
  printField(chalk, "Report", reportPath);

  if (summary.failed > 0) {
    process.exitCode = 1;
  }
}

function createParser() {
  const parser = new ArgumentParser({
    prog: "r2.js",
    description: "Upload a file or directory to Cloudflare R2 using the S3-compatible API.",
  });

  parser.add_argument("--upload", {
    dest: "uploadPath",
    metavar: "PATH",
    help: "File or directory to upload. Defaults to R2_UPLOAD_PATH from .env.",
  });

  parser.add_argument("--prefix", {
    metavar: "PREFIX",
    help: "Object key prefix. Defaults to R2_PREFIX from .env.",
  });

  parser.add_argument("--bucket", {
    dest: "bucketName",
    metavar: "NAME",
    help: "Target bucket name. Defaults to R2_BUCKET_NAME from .env.",
  });

  parser.add_argument("--concurrency", {
    metavar: "NUMBER",
    help: "Concurrent uploads. Defaults to R2_CONCURRENCY from .env.",
  });

  parser.add_argument("--report-dir", {
    dest: "reportDir",
    metavar: "PATH",
    help: "Directory for JSON reports. Defaults to R2_REPORT_DIR from .env.",
  });

  parser.add_argument("--endpoint", {
    metavar: "URL",
    help: "Custom S3-compatible endpoint. Defaults to R2_ENDPOINT or the Cloudflare R2 account endpoint.",
  });

  return parser;
}

function printField(chalk, label, value) {
  const renderedValue = typeof value === "string" ? chalk.white(value) : value;
  console.log(`${chalk.gray(`${label}:`.padEnd(13))} ${renderedValue}`);
}

function formatBytes(bytes) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value.toFixed(value >= 10 ? 1 : 2)} ${units[unitIndex]}`;
}

function formatDuration(durationMs) {
  if (durationMs < 1000) {
    return `${durationMs} ms`;
  }

  const totalSeconds = durationMs / 1000;
  if (totalSeconds < 60) {
    return `${totalSeconds.toFixed(1)} s`;
  }

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.round(totalSeconds % 60);
  return `${minutes}m ${seconds}s`;
}

function formatError(error) {
  return error instanceof Error ? error.message : String(error);
}

main().catch((error) => {
  console.error(chalk.red(`Upload failed: ${formatError(error)}`));
  process.exit(1);
});
