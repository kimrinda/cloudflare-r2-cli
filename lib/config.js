import { existsSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";

import { config as loadEnvFile } from "dotenv";

const DEFAULT_CONCURRENCY = 10;
const DEFAULT_REPORT_DIR = "./reports";

export function loadUploaderConfig(cliRoot, overrides = {}) {
  const envPath = resolve(cliRoot, ".env");
  const hasEnvFile = existsSync(envPath);

  if (hasEnvFile) {
    const result = loadEnvFile({ path: envPath, override: false, quiet: true });
    if (result.error) {
      throw result.error;
    }
  }

  const accountId = readRequiredEnv("R2_ACCOUNT_ID", envPath, hasEnvFile);
  const accessKeyId = readRequiredEnv("R2_ACCESS_KEY_ID", envPath, hasEnvFile);
  const secretAccessKey = readRequiredEnv("R2_SECRET_ACCESS_KEY", envPath, hasEnvFile);
  const uploadPath = readRequiredOption(
    overrides.uploadPath,
    "--upload",
    "R2_UPLOAD_PATH",
    envPath,
    hasEnvFile,
  );
  const bucketName = readRequiredOption(
    overrides.bucketName,
    "--bucket",
    "R2_BUCKET_NAME",
    envPath,
    hasEnvFile,
  );
  const rawConcurrency = normalizeValue(overrides.concurrency);
  const concurrency = rawConcurrency
    ? readPositiveInteger(rawConcurrency, "--concurrency")
    : readPositiveInteger(process.env.R2_CONCURRENCY ?? String(DEFAULT_CONCURRENCY), "R2_CONCURRENCY");
  const prefix = normalizePrefix(overrides.prefix ?? process.env.R2_PREFIX ?? "");
  const reportDir = resolvePath(
    cliRoot,
    normalizeValue(overrides.reportDir) ?? process.env.R2_REPORT_DIR ?? DEFAULT_REPORT_DIR,
  );
  const endpoint =
    normalizeValue(overrides.endpoint) ??
    normalizeValue(process.env.R2_ENDPOINT) ??
    `https://${accountId}.r2.cloudflarestorage.com`;

  return {
    envPath,
    accountId,
    accessKeyId,
    secretAccessKey,
    uploadPath,
    bucketName,
    concurrency,
    prefix,
    reportDir,
    endpoint,
  };
}

function readRequiredEnv(key, envPath, hasEnvFile) {
  const value = normalizeValue(process.env[key]);

  if (!value) {
    throw new Error(`Missing ${key}. Set it in ${describeEnvironmentSource(envPath, hasEnvFile)}.`);
  }

  return value;
}

function readRequiredOption(cliValue, cliFlag, envKey, envPath, hasEnvFile) {
  const value = normalizeValue(cliValue) ?? normalizeValue(process.env[envKey]);

  if (!value) {
    throw new Error(
      `Missing ${cliFlag}. Provide ${cliFlag} or set ${envKey} in ${describeEnvironmentSource(envPath, hasEnvFile)}.`,
    );
  }

  return value;
}

function readPositiveInteger(value, key) {
  const parsedValue = Number.parseInt(value, 10);

  if (!Number.isInteger(parsedValue) || parsedValue <= 0) {
    throw new Error(`${key} must be a positive integer.`);
  }

  return parsedValue;
}

function normalizePrefix(value) {
  const normalizedValue = value.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  return normalizedValue ? `${normalizedValue}/` : "";
}

function resolvePath(cliRoot, targetPath) {
  return isAbsolute(targetPath) ? targetPath : resolve(cliRoot, targetPath);
}

function normalizeValue(value) {
  if (typeof value !== "string") {
    return undefined;
  }

  const trimmedValue = value.trim();
  return trimmedValue ? trimmedValue : undefined;
}

function describeEnvironmentSource(envPath, hasEnvFile) {
  return hasEnvFile ? `${envPath} or your shell environment` : `a .env file at ${envPath} or your shell environment`;
}
