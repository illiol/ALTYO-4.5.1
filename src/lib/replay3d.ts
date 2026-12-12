import { TrackPoint } from '../types/altyo';

export interface ReplaySample {
  index: number;
  tMs: number;
  lat: number;
  lon: number;
  ele: number;
  distKm: number;
  elevGainM: number;
  slopePct: number;
  hr?: number;
  cad?: number;
  speedKmh: number;
  bearingDeg: number;
}

export type Camera3DMode = 'follow' | 'overview' | 'free';
export type ColorMetric3D = 'slope' | 'hr' | 'speed';

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function computeBearingDeg(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const dLon = toRad(lon2 - lon1);
  const y = Math.sin(dLon) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLon);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function decimateTrackPoints(points: TrackPoint[], maxPoints = 900): TrackPoint[] {
  if (points.length <= maxPoints || maxPoints < 3) return points;
  const step = (points.length - 1) / (maxPoints - 1);
  const result: TrackPoint[] = [];
  for (let i = 0; i < maxPoints - 1; i++) {
    result.push(points[Math.round(i * step)]);
  }
  result.push(points[points.length - 1]);
  return result;
}

export function buildReplaySamples(
  points: TrackPoint[],
  totalDurationSec: number,
  maxRenderPoints = 900
): ReplaySample[] {
  if (!points.length) return [];

  const sampledPoints = decimateTrackPoints(points, maxRenderPoints);
  const hasTimestamps = sampledPoints.some((p) => Boolean(p.time));
  const parsedTimes = sampledPoints.map((p, idx) => {
    if (hasTimestamps && p.time) {
      const ms = Date.parse(p.time);
      if (!Number.isNaN(ms)) return ms;
    }
    const ratio = sampledPoints.length > 1 ? idx / (sampledPoints.length - 1) : 0;
    return ratio * Math.max(60, totalDurationSec) * 1000;
  });

  const t0 = parsedTimes[0];
  let cumDistM = 0;
  let cumElevGain = 0;

  return sampledPoints.map((pt, i) => {
    if (i > 0) {
      const prev = sampledPoints[i - 1];
      const segM = haversineMeters(prev.lat, prev.lon, pt.lat, pt.lon);
      const dEle = pt.ele - prev.ele;
      const dtSec = Math.max(1, (parsedTimes[i] - parsedTimes[i - 1]) / 1000);
      cumDistM += segM;
      if (dEle > 0.3) cumElevGain += dEle;
      const slopePct = segM > 2 ? Math.max(-45, Math.min(45, (dEle / segM) * 100)) : 0;
      const speedKmh = (segM / dtSec) * 3.6;
      const bearingDeg =
        segM > 0.5
          ? computeBearingDeg(prev.lat, prev.lon, pt.lat, pt.lon)
          : i > 1
          ? computeBearingDeg(sampledPoints[i - 2].lat, sampledPoints[i - 2].lon, prev.lat, prev.lon)
          : 0;

      return {
        index: i,
        tMs: Math.max(0, parsedTimes[i] - t0),
        lat: pt.lat,
        lon: pt.lon,
        ele: pt.ele,
        distKm: Math.round((cumDistM / 1000) * 100) / 100,
        elevGainM: Math.round(cumElevGain),
        slopePct: Math.round(slopePct * 10) / 10,
        hr: pt.hr,
        cad: pt.cad,
        speedKmh: Math.round(Math.min(120, speedKmh) * 10) / 10,
        bearingDeg: Math.round(bearingDeg)
      };
    }

    const nextPt = sampledPoints[1];
    return {
      index: 0,
      tMs: 0,
      lat: pt.lat,
      lon: pt.lon,
      ele: pt.ele,
      distKm: 0,
      elevGainM: 0,
      slopePct: 0,
      hr: pt.hr,
      cad: pt.cad,
      speedKmh: 0,
      bearingDeg: nextPt ? Math.round(computeBearingDeg(pt.lat, pt.lon, nextPt.lat, nextPt.lon)) : 0
    };
  });
}

export function getSampleAtElapsedMs(samples: ReplaySample[], elapsedMs: number): ReplaySample | null {
  if (!samples.length) return null;
  if (elapsedMs <= samples[0].tMs) return samples[0];
  if (elapsedMs >= samples[samples.length - 1].tMs) return samples[samples.length - 1];

  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi - 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (samples[mid].tMs <= elapsedMs) lo = mid;
    else hi = mid;
  }

  const a = samples[lo];
  const b = samples[hi];
  const ratio = b.tMs === a.tMs ? 0 : (elapsedMs - a.tMs) / (b.tMs - a.tMs);

  return {
    index: lo,
    tMs: elapsedMs,
    lat: a.lat + (b.lat - a.lat) * ratio,
    lon: a.lon + (b.lon - a.lon) * ratio,
    ele: Math.round((a.ele + (b.ele - a.ele) * ratio) * 10) / 10,
    distKm: Math.round((a.distKm + (b.distKm - a.distKm) * ratio) * 100) / 100,
    elevGainM: Math.round(a.elevGainM + (b.elevGainM - a.elevGainM) * ratio),
    slopePct: Math.round((a.slopePct + (b.slopePct - a.slopePct) * ratio) * 10) / 10,
    hr:
      a.hr !== undefined && b.hr !== undefined
        ? Math.round(a.hr + (b.hr - a.hr) * ratio)
        : a.hr ?? b.hr,
    cad:
      a.cad !== undefined && b.cad !== undefined
        ? Math.round(a.cad + (b.cad - a.cad) * ratio)
        : a.cad ?? b.cad,
    speedKmh: Math.round((a.speedKmh + (b.speedKmh - a.speedKmh) * ratio) * 10) / 10,
    bearingDeg: a.bearingDeg
  };
}

export function getMetricColor(sample: ReplaySample, metric: ColorMetric3D): string {
  if (metric === 'hr' && sample.hr) {
    if (sample.hr >= 170) return '#ef4444';
    if (sample.hr >= 152) return '#f97316';
    if (sample.hr >= 132) return '#eab308';
    return '#10b981';
  }
  if (metric === 'speed') {
    if (sample.speedKmh >= 25) return '#38bdf8';
    if (sample.speedKmh >= 12) return '#10b981';
    return '#a78bfa';
  }
  if (sample.slopePct >= 12) return '#ef4444';
  if (sample.slopePct >= 5) return '#f59e0b';
  if (sample.slopePct <= -8) return '#38bdf8';
  return '#10b981';
}
