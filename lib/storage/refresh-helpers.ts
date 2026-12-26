import fs from 'node:fs/promises';
import path from 'node:path';

export function stripWeakEtag(etag: string | null | undefined): string | undefined {
  if (!etag) return undefined;
  return etag.replace(/^W\//i, '');
}

export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`;
}

export function bundlesAreEquivalent(a: unknown, b: unknown): boolean {
  const cloneWithoutTimestamp = (v: unknown): unknown => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
    const copy = { ...(v as Record<string, unknown>) };
    delete copy.publishedAt;
    delete copy.storageSource;
    return copy;
  };
  return stableStringify(cloneWithoutTimestamp(a)) === stableStringify(cloneWithoutTimestamp(b));
}

export async function writeFileAtomic(targetPath: string, content: string): Promise<void> {
  const dir = path.dirname(targetPath);
  await fs.mkdir(dir, { recursive: true });
  const tempPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  try {
    await fs.writeFile(tempPath, content, 'utf8');
    await fs.rename(tempPath, targetPath);
  } catch (err) {
    try {
      await fs.unlink(tempPath);
    } catch {
      // ignore cleanup error
    }
    throw err;
  }
}

export async function writeImmutableLocalFile(targetPath: string, content: string): Promise<'created' | 'reused'> {
  const dir = path.dirname(targetPath);
  await fs.mkdir(dir, { recursive: true });
  try {
    await fs.access(targetPath);
    return 'reused';
  } catch {
    // does not exist yet
  }
  const tempPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  try {
    await fs.writeFile(tempPath, content, 'utf8');
    try {
      await fs.link(tempPath, targetPath);
      await fs.unlink(tempPath);
      return 'created';
    } catch (linkErr) {
      const code = (linkErr as NodeJS.ErrnoException)?.code;
      if (code === 'EEXIST') {
        await fs.unlink(tempPath).catch(() => {});
        return 'reused';
      }
      if (code === 'EPERM' || code === 'EXDEV') {
        try {
          await fs.access(targetPath);
          await fs.unlink(tempPath).catch(() => {});
          return 'reused';
        } catch {
          await fs.rename(tempPath, targetPath);
          return 'created';
        }
      }
      await fs.unlink(tempPath).catch(() => {});
      throw linkErr;
    }
  } catch (err) {
    await fs.unlink(tempPath).catch(() => {});
    throw err;
  }
}

export function isPointerRevisionNewerOrEqual(candidateWeek: string, currentWeek: string | undefined): boolean {
  if (!currentWeek) return true;
  return candidateWeek >= currentWeek;
}
