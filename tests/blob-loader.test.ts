import { afterEach, describe, expect, it } from 'vitest';
import { hasBlobRuntimeConfig, loadEditionResult } from '@/lib/storage/blob-loader';
import { bundlesAreEquivalent, stripWeakEtag } from '@/lib/storage/refresh-helpers';

const originalEnv = { ...process.env };

afterEach(() => {
  process.env = { ...originalEnv };
});

describe('blob-loader & refresh helpers', () => {
  it('strips weak W/ ETag prefix cleanly', () => {
    expect(stripWeakEtag('W/"abc123"')).toBe('"abc123"');
    expect(stripWeakEtag('"strong"')).toBe('"strong"');
    expect(stripWeakEtag(undefined)).toBeUndefined();
  });

  it('detects Vercel OIDC + BLOB_STORE_ID runtime config without static token', () => {
    delete process.env.BLOB_READ_WRITE_TOKEN;
    process.env.BLOB_STORE_ID = 'store_test123';
    process.env.VERCEL = '1';
    expect(hasBlobRuntimeConfig()).toBe(true);
  });

  it('compares bundles ignoring key ordering and publishedAt timestamp', () => {
    const a = { z: 1, a: 2, publishedAt: '2026-12-20T00:00:00Z' };
    const b = { a: 2, z: 1, publishedAt: '2026-12-26T12:00:00Z', storageSource: 'local-file' };
    expect(bundlesAreEquivalent(a, b)).toBe(true);
  });

  it('returns ok for local bundled edition and empty for missing revision', async () => {
    delete process.env.BLOB_READ_WRITE_TOKEN;
    delete process.env.BLOB_STORE_ID;
    const okRes = await loadEditionResult();
    expect(okRes.status).toBe('ok');
    if (okRes.status === 'ok') {
      expect(okRes.bundle.questions.length).toBeGreaterThan(0);
    }

    const emptyRes = await loadEditionResult('does-not-exist-rev');
    expect(emptyRes.status).toBe('empty');
  });
});
