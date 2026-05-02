import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { createReadStream } from "node:fs";
import { lookup } from "mime-types";

const DEFAULT_CONTENT_TYPE = "application/octet-stream";

export function createR2Client(config) {
  return new S3Client({
    region: "auto",
    endpoint: config.endpoint,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
}

export async function uploadItems({
  client,
  bucketName,
  prefix,
  items,
  concurrency,
  progress,
}) {
  const startedAt = Date.now();
  const state = { uploaded: 0, failed: 0 };
  const results = new Array(items.length);

  progress.render(state);

  if (items.length === 0) {
    progress.finish(state);
    return {
      summary: {
        total: 0,
        uploaded: 0,
        failed: 0,
        remaining: 0,
        durationMs: 0,
      },
      results,
    };
  }

  let nextIndex = 0;
  const workerCount = Math.min(concurrency, items.length);

  async function worker() {
    while (true) {
      const currentIndex = nextIndex;
      nextIndex += 1;

      if (currentIndex >= items.length) {
        return;
      }

      const item = items[currentIndex];
      const key = toObjectKey(prefix, item.relativePath);
      const contentType = detectContentType(item.relativePath);
      const itemStartedAt = Date.now();

      try {
        await client.send(
          new PutObjectCommand({
            Bucket: bucketName,
            Key: key,
            Body: createReadStream(item.absolutePath),
            ContentType: contentType,
          }),
        );

        state.uploaded += 1;
        results[currentIndex] = {
          status: "uploaded",
          key,
          localPath: item.absolutePath,
          relativePath: item.relativePath,
          size: item.size,
          contentType,
          durationMs: Date.now() - itemStartedAt,
          completedAt: new Date().toISOString(),
        };
      } catch (error) {
        state.failed += 1;
        results[currentIndex] = {
          status: "failed",
          key,
          localPath: item.absolutePath,
          relativePath: item.relativePath,
          size: item.size,
          contentType,
          durationMs: Date.now() - itemStartedAt,
          completedAt: new Date().toISOString(),
          error: formatError(error),
        };
      }

      progress.render(state);
    }
  }

  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  progress.finish(state);

  return {
    summary: {
      total: items.length,
      uploaded: state.uploaded,
      failed: state.failed,
      remaining: 0,
      durationMs: Date.now() - startedAt,
    },
    results,
  };
}

function toObjectKey(prefix, relativePath) {
  const normalizedPath = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  return `${prefix}${normalizedPath}`;
}

function detectContentType(filePath) {
  const contentType = lookup(filePath);
  return typeof contentType === "string" ? contentType : DEFAULT_CONTENT_TYPE;
}

function formatError(error) {
  return error instanceof Error ? error.message : String(error);
}
