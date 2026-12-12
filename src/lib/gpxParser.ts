import { ActivityRecord, KmSplit, SportId, TrackPoint } from '../types/altyo';

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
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

export function computeTrackHash(points: TrackPoint[], dateStr: string): string {
  if (!points.length) return `empty-${dateStr}`;
  const first = points[0];
  const last = points[points.length - 1];
  return `${dateStr}_${points.length}_${first.lat.toFixed(4)}_${first.lon.toFixed(4)}_${last.lat.toFixed(4)}_${last.lon.toFixed(4)}`;
}

export function parseActivityXml(
  xmlText: string,
  fallbackTitle: string,
  userId: string,
  sport: SportId = 'trail'
): ActivityRecord {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const parserError = doc.querySelector('parsererror');
  if (parserError) {
    throw new Error('Fichier XML invalide ou corrompu.');
  }

  const isTcx = Boolean(doc.querySelector('TrainingCenterDatabase'));
  let title = fallbackTitle;
  let points: TrackPoint[] = [];

  if (isTcx) {
    const idEl = doc.querySelector('Activity > Id');
    if (idEl?.textContent) title = `${fallbackTitle} (${idEl.textContent.slice(0, 10)})`;
    const tps = Array.from(doc.querySelectorAll('Trackpoint'));
    points = tps
      .map((tp) => {
        const lat = parseFloat(tp.querySelector('Position > LatitudeDegrees')?.textContent || 'NaN');
        const lon = parseFloat(tp.querySelector('Position > LongitudeDegrees')?.textContent || 'NaN');
        if (Number.isNaN(lat) || Number.isNaN(lon)) return null;
        const ele = parseFloat(tp.querySelector('AltitudeMeters')?.textContent || '0');
        const hr = parseFloat(tp.querySelector('HeartRateBpm > Value')?.textContent || 'NaN');
        const cad = parseFloat(tp.querySelector('Cadence')?.textContent || 'NaN');
        const time = tp.querySelector('Time')?.textContent || undefined;
        return {
          lat,
          lon,
          ele: Number.isNaN(ele) ? 0 : ele,
          hr: Number.isNaN(hr) ? undefined : hr,
          cad: Number.isNaN(cad) ? undefined : cad,
          time
        };
      })
      .filter(Boolean) as TrackPoint[];
  } else {
    const nameEl = doc.querySelector('trk > name') || doc.querySelector('metadata > name');
    if (nameEl?.textContent?.trim()) title = nameEl.textContent.trim();
    const trkpts = Array.from(doc.querySelectorAll('trkpt'));
    points = trkpts
      .map((pt) => {
        const lat = parseFloat(pt.getAttribute('lat') || 'NaN');
        const lon = parseFloat(pt.getAttribute('lon') || 'NaN');
        if (Number.isNaN(lat) || Number.isNaN(lon)) return null;
        const ele = parseFloat(pt.querySelector('ele')?.textContent || '0');
        const hrText = pt.getElementsByTagNameNS('*', 'hr')[0]?.textContent;
        const cadText = pt.getElementsByTagNameNS('*', 'cad')[0]?.textContent;
        const time = pt.querySelector('time')?.textContent || undefined;
        return {
          lat,
          lon,
          ele: Number.isNaN(ele) ? 0 : ele,
          hr: hrText ? parseFloat(hrText) : undefined,
          cad: cadText ? parseFloat(cadText) : undefined,
          time
        };
      })
      .filter(Boolean) as TrackPoint[];
  }

  if (points.length < 2) {
    throw new Error('La trace ne contient pas assez de points GPS exploitables (minimum 2).');
  }

  let distanceKm = 0;
  let elevationGainM = 0;
  let elevationLossM = 0;
  let maxEleM = points[0].ele;
  let minEleM = points[0].ele;
  let hrSum = 0;
  let hrCount = 0;
  let maxHr = 0;
  let cadSum = 0;
  let cadCount = 0;

  const splits: KmSplit[] = [];
  let splitDist = 0;
  let splitStartTime = points[0].time ? Date.parse(points[0].time) : 0;
  let splitStartEle = points[0].ele;

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const segDist = haversineKm(prev.lat, prev.lon, curr.lat, curr.lon);
    distanceKm += segDist;
    splitDist += segDist;

    const diff = curr.ele - prev.ele;
    if (diff > 0.5) elevationGainM += diff;
    else if (diff < -0.5) elevationLossM += Math.abs(diff);

    if (curr.ele > maxEleM) maxEleM = curr.ele;
    if (curr.ele < minEleM) minEleM = curr.ele;

    if (curr.hr) {
      hrSum += curr.hr;
      hrCount++;
      if (curr.hr > maxHr) maxHr = curr.hr;
    }
    if (curr.cad) {
      cadSum += curr.cad;
      cadCount++;
    }

    if (splitDist >= 1.0 || i === points.length - 1) {
      const currTime = curr.time ? Date.parse(curr.time) : 0;
      const durationSec =
        splitStartTime && currTime > splitStartTime
          ? Math.round((currTime - splitStartTime) / 1000)
          : Math.round(splitDist * 330);
      const paceMinPerKm = splitDist > 0 ? durationSec / 60 / splitDist : 0;
      const elevDiffM = Math.round(curr.ele - splitStartEle);
      // Kilomètre-effort (ITRA/trail: +100m D+ équivaut à +1 km plat)
      const effortDist = splitDist + Math.max(0, elevDiffM) / 100;
      const effortPaceMinPerKm = effortDist > 0 ? durationSec / 60 / effortDist : paceMinPerKm;

      splits.push({
        km: splits.length + 1,
        distanceKm: Math.round(splitDist * 100) / 100,
        durationSec,
        paceMinPerKm: Math.round(paceMinPerKm * 100) / 100,
        elevDiffM,
        effortPaceMinPerKm: Math.round(effortPaceMinPerKm * 100) / 100
      });

      splitDist = 0;
      splitStartTime = currTime;
      splitStartEle = curr.ele;
    }
  }

  const startTs = points[0].time ? Date.parse(points[0].time) : NaN;
  const endTs = points[points.length - 1].time ? Date.parse(points[points.length - 1].time) : NaN;
  const durationSec =
    !Number.isNaN(startTs) && !Number.isNaN(endTs) && endTs > startTs
      ? Math.round((endTs - startTs) / 1000)
      : splits.reduce((acc, s) => acc + s.durationSec, 0);

  const date = !Number.isNaN(startTs)
    ? new Date(startTs).toISOString().slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  const avgSpeedKmh = durationSec > 0 ? (distanceKm / (durationSec / 3600)) : 0;
  const avgPaceMinPerKm = distanceKm > 0 ? (durationSec / 60) / distanceKm : undefined;
  const trainingLoad = Math.round((durationSec / 60) * 0.85 + elevationGainM * 0.04);

  return {
    id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    userId,
    title,
    sport,
    date,
    durationSec,
    distanceKm: Math.round(distanceKm * 100) / 100,
    elevationGainM: Math.round(elevationGainM),
    elevationLossM: Math.round(elevationLossM),
    maxEleM: Math.round(maxEleM),
    minEleM: Math.round(minEleM),
    avgPaceMinPerKm: avgPaceMinPerKm ? Math.round(avgPaceMinPerKm * 100) / 100 : undefined,
    avgSpeedKmh: Math.round(avgSpeedKmh * 10) / 10,
    avgHr: hrCount ? Math.round(hrSum / hrCount) : undefined,
    maxHr: maxHr || undefined,
    avgCadence: cadCount ? Math.round(cadSum / cadCount) : undefined,
    calories: Math.round(distanceKm * 62 + elevationGainM * 0.4),
    trainingLoad,
    source: isTcx ? 'tcx' : 'gpx',
    hash: computeTrackHash(points, date),
    points,
    splits
  };
}


export async function parseActivityFile(
  content: string,
  fileName: string,
  userId: string,
  sport: SportId = 'trail'
): Promise<ActivityRecord | null> {
  try {
    const cleanTitle = fileName.replace(/\.(gpx|tcx|xml)$/i, '');
    return parseActivityXml(content, cleanTitle, userId, sport);
  } catch {
    return null;
  }
}
