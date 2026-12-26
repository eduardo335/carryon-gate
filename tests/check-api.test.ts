import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/check/route';

describe('GET /api/check v2', () => {
  it('returns FAIL_OVERSIZE for Travelpro 21" on Korean Air', async () => {
    const req = new NextRequest(
      'http://localhost:3000/api/check?airline=korean-air&model=travelpro-platinum-elite-21&personal=2.0',
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.result.sizeVerdict).toBe('FAIL_OVERSIZE');
  });

  it('catches 10.04kg exact integer-gram overweight boundary', async () => {
    const req = new NextRequest(
      'http://localhost:3000/api/check?airline=korean-air&h=55&w=35&d=20&kg=3.54&personal=2&packed=4.5',
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.result.weightVerdict).toBe('OVERWEIGHT');
    expect(json.result.overallPass).toBe(false);
    expect(json.result.totalWeightGrams).toBe(10040);
  });

  it('returns 400 when custom=1 lacks dimensions', async () => {
    const req = new NextRequest('http://localhost:3000/api/check?airline=korean-air&custom=1');
    const res = await GET(req);
    expect(res.status).toBe(400);
  });

  it('returns 404 when airline is unknown', async () => {
    const req = new NextRequest('http://localhost:3000/api/check?airline=unknown&model=samsonite-c-lite-55-20');
    const res = await GET(req);
    expect(res.status).toBe(404);
  });
});
