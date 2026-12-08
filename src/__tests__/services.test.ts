import { describe, expect, it, vi } from 'vitest';
import { calculateDistanceMeters, findNearbyMosques } from '@/services/mosqueFinder';
import { computeLiveSubuhCountdown, fetchJakimSubuhWindow } from '@/services/jakimApi';
import { getBadgeProgress } from '@/features/dashboard/streakBadges';

describe('mosqueFinder', () => {
  it('computes 0m for identical coordinates and accurate distance for nearby points', () => {
    expect(calculateDistanceMeters(3.1419, 101.6917, 3.1419, 101.6917)).toBe(0);
    // ~111m per 0.001 deg latitude
    const dist = calculateDistanceMeters(3.1419, 101.6917, 3.1429, 101.6917);
    expect(dist).toBeGreaterThan(100);
    expect(dist).toBeLessThan(120);
  });

  it('trusts an empty edge-proxy scan instead of querying Overpass mirrors again', async () => {
    let calls = 0;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      calls += 1;
      return new Response(JSON.stringify({ elements: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });

    const result = await findNearbyMosques(1.111, 102.222);
    expect(result).toEqual([]);
    expect(calls).toBe(1);
    fetchSpy.mockRestore();
  });

  it('surfaces a busy error on proxy rate limit without querying Overpass mirrors', async () => {
    let calls = 0;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      calls += 1;
      return new Response(JSON.stringify({ error: 'Too many requests' }), { status: 429 });
    });

    await expect(findNearbyMosques(-7.333, 108.444)).rejects.toThrow('sedang sibuk');
    expect(calls).toBe(1);
    fetchSpy.mockRestore();
  });

  it('falls back to direct Overpass mirrors when the edge proxy is unavailable', async () => {
    let calls = 0;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      calls += 1;
      if (calls === 1) return new Response('bad gateway', { status: 502 });
      return new Response(
        JSON.stringify({
          elements: [
            { type: 'node', id: 42, lat: -8.55, lon: 109.66, tags: { name: 'Masjid Ujian' } },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    });

    const result = await findNearbyMosques(-8.55, 109.66, 2000);
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Masjid Ujian');
    fetchSpy.mockRestore();
  });
});

describe('jakimApi', () => {
  it('reports before, inside, and after the 15-minute Subuh window', () => {
    const info = { subuhTimestamp: 1000, checkInCloseTimestamp: 1900 };
    expect(computeLiveSubuhCountdown(info, 999, 'ms').status).toBe('before_subuh');
    expect(computeLiveSubuhCountdown(info, 1000, 'ms').status).toBe('in_window');
    expect(computeLiveSubuhCountdown(info, 1900, 'ms').status).toBe('in_window');
    expect(computeLiveSubuhCountdown(info, 1901, 'ms').status).toBe('after_syuruk');
  });

  it('falls back gracefully when JAKIM API is unreachable', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('offline'));
    const info = await fetchJakimSubuhWindow('WLY01');
    expect(info.zone).toBe('WLY01');
    expect(info.source).toBe('fallback');
    expect(info.subuhTime).toBeTruthy();
    expect(info.syurukTime).toBeTruthy();
    fetchSpy.mockRestore();
  });
});

describe('streakBadges', () => {
  it('computes current and next badge at tier boundaries', () => {
    expect(getBadgeProgress(0).current).toBeNull();
    expect(getBadgeProgress(0).next?.minDays).toBe(1);
    expect(getBadgeProgress(1).current?.level).toBe(1);
    expect(getBadgeProgress(2).next?.minDays).toBe(3);
    const at30 = getBadgeProgress(30);
    expect(at30.current?.minDays).toBeLessThanOrEqual(30);
    expect(at30.next?.minDays ?? Number.POSITIVE_INFINITY).toBeGreaterThan(30);
    expect(getBadgeProgress(100000).next).toBeNull();
  });
});
