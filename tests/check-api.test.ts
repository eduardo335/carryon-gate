import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/check/route';

describe('GET /api/check', () => {
  it('returns 200 with deterministic result for valid airline and model', async () => {
    const req = new NextRequest(
      'http://localhost:3000/api/check?airline=korean-air&model=travelpro-platinum-elite&personal=2.0',
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.result.sizeVerdict).toBe('FAIL_OVERSIZE');
  });

  it('returns 400 when airline is missing', async () => {
    const req = new NextRequest('http://localhost:3000/api/check?model=travelpro-platinum-elite');
    const res = await GET(req);
    expect(res.status).toBe(400);
  });

  it('returns 404 when model or airline is unknown', async () => {
    const req = new NextRequest('http://localhost:3000/api/check?airline=unknown&model=travelpro-platinum-elite');
    const res = await GET(req);
    expect(res.status).toBe(404);
  });
});
