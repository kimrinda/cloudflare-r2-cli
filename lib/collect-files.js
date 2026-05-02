import { readdir, stat } from "node:fs/promises";
import { basename, relative, resolve } from "node:path";

export async function collectUploadItems(targetInput) {
  const sourcePath = resolve(process.cwd(), targetInput);
  const sourceStats = await readStats(sourcePath, targetInput);

  if (sourceStats.isFile()) {
    return {
      sourcePath,
      sourceType: "file",
      items: [
        {
          absolutePath: sourcePath,
          relativePath: basename(sourcePath),
          size: sourceStats.size,
        },
      ],
    };
  }

  if (!sourceStats.isDirectory()) {
    throw new Error(`Upload target must be a file or directory: ${sourcePath}`);
  }

  const items = await walkDirectory(sourcePath, sourcePath);
  items.sort((left, right) => left.relativePath.localeCompare(right.relativePath));

  return {
    sourcePath,
    sourceType: "directory",
    items,
  };
}

async function walkDirectory(rootPath, currentPath) {
  const entries = await readdir(currentPath, { withFileTypes: true });
  const items = [];

  for (const entry of entries) {
    const entryPath = resolve(currentPath, entry.name);

    if (entry.isDirectory()) {
      items.push(...(await walkDirectory(rootPath, entryPath)));
      continue;
    }

    if (!entry.isFile()) {
      continue;
    }

    const entryStats = await stat(entryPath);
    items.push({
      absolutePath: entryPath,
      relativePath: toPosixPath(relative(rootPath, entryPath)),
      size: entryStats.size,
    });
  }

  return items;
}

async function readStats(sourcePath, targetInput) {
  try {
    return await stat(sourcePath);
  } catch {
    throw new Error(`Upload target not found: ${targetInput}`);
  }
}

function toPosixPath(filePath) {
  return filePath.replace(/\\/g, "/");
}
