import fs from 'node:fs/promises';
import path from 'node:path';
import { cache } from 'react';
import { get } from '@vercel/blob';
import type { EditionBundle, EditionPointer } from '@/lib/types';

export const POINTER_PATH = 'editions/latest.json';
const BLOB_TIMEOUT_MS = 8000;

export function hasBlobRuntimeConfig(): boolean {
  if (process.env.BLOB_READ_WRITE_TOKEN && process.env.BLOB_READ_WRITE_TOKEN.trim().length > 0) {
    return true;
  }
  if (
    process.env.BLOB_STORE_ID &&
    process.env.BLOB_STORE_ID.trim().length > 0 &&
    (process.env.VERCEL === '1' || process.env.VERCEL_ENV)
  ) {
    return true;
  }
  return false;
}

async function readStreamToString(stream: ReadableStream<Uint8Array>): Promise<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let result = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) result += decoder.decode(value, { stream: true });
  }
  result += decoder.decode();
  return result;
}

async function readPrivateBlobJson<T>(
  pathname: string,
  useCache: boolean,
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BLOB_TIMEOUT_MS);

  try {
    const res = await get(pathname, {
      access: 'private',
      useCache,
      abortSignal: controller.signal,
    });
    if (!res || res.statusCode !== 200 || !res.stream) {
      return null;
    }
    const text = await readStreamToString(res.stream);
    return JSON.parse(text) as T;
  } catch {
    throw new Error('STORAGE_READ_FAILED');
  } finally {
    clearTimeout(timer);
  }
}

async function readLocalEditionBundle(revision?: string): Promise<EditionBundle | null> {
  const baseDir = path.join(process.cwd(), 'data', 'editions');
  try {
    let targetRev = revision;
    if (!targetRev) {
      const pointerRaw = await fs.readFile(path.join(baseDir, 'latest.json'), 'utf8');
      const pointer = JSON.parse(pointerRaw) as EditionPointer;
      targetRev = pointer.revision;
    }
    if (!targetRev || !/^[a-zA-Z0-9._-]+$/.test(targetRev)) {
      return null;
    }
    const bundleRaw = await fs.readFile(path.join(baseDir, targetRev, 'bundle.json'), 'utf8');
    const bundle = JSON.parse(bundleRaw) as EditionBundle;
    return { ...bundle, storageSource: 'local-file' };
  } catch {
    return null;
  }
}

export const loadEditionBundle = cache(async (requestedRevision?: string): Promise<EditionBundle | null> => {
  const cleanRev =
    requestedRevision && /^[a-zA-Z0-9._-]+$/.test(requestedRevision.trim())
      ? requestedRevision.trim()
      : undefined;

  if (hasBlobRuntimeConfig()) {
    try {
      let targetPath: string;
      if (cleanRev) {
        targetPath = `editions/${cleanRev}/bundle.json`;
      } else {
        const pointer = await readPrivateBlobJson<EditionPointer>(POINTER_PATH, false);
        if (!pointer?.bundlePath) {
          throw new Error('STORAGE_POINTER_MISSING');
        }
        targetPath = pointer.bundlePath;
      }
      const bundle = await readPrivateBlobJson<EditionBundle>(targetPath, true);
      if (!bundle) return null;
      return { ...bundle, storageSource: 'vercel-blob' };
    } catch {
      // Mask internal Blob stack/credentials; allow local fallback ONLY outside Vercel prod
      if (process.env.VERCEL_ENV === 'production') {
        throw new Error('STORAGE_UNAVAILABLE');
      }
      return readLocalEditionBundle(cleanRev);
    }
  }

  return readLocalEditionBundle(cleanRev);
});

export type EditionLoadResult =
  | { status: 'ok'; bundle: EditionBundle }
  | { status: 'empty'; bundle: null; reason: string }
  | { status: 'error'; bundle: null; reason: string };

export const loadEditionResult = cache(
  async (requestedRevision?: string): Promise<EditionLoadResult> => {
    try {
      const bundle = await loadEditionBundle(requestedRevision);
      if (!bundle) {
        return {
          status: 'empty',
          bundle: null,
          reason: '저장된 GenRank.com 측정 번들이 아직 없습니다.',
        };
      }
      if (!Array.isArray(bundle.questions) || bundle.questions.length === 0) {
        return {
          status: 'empty',
          bundle: null,
          reason: '선택한 측정 에디션에 표시할 질문 응답이 비어 있습니다.',
        };
      }
      return { status: 'ok', bundle };
    } catch {
      return {
        status: 'error',
        bundle: null,
        reason: 'GenRank.com 보관 데이터 요청에 실패하거나 응답 시간이 초과되었습니다.',
      };
    }
  },
);
