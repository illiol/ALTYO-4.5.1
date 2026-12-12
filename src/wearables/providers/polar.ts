import { UnifiedActivity } from '../unified_types';

function parseIsoDuration(iso: string): number {
  const match = /PT(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?/.exec(iso || '');
  if (!match) return 0;
  return (Number(match[1] || 0) * 3600) + (Number(match[2] || 0) * 60) + Number(match[3] || 0);
}

export function normalizePolarExercise(userId: string, raw: any): UnifiedActivity {
  const dur = parseIsoDuration(raw.duration);
  return {
    id: `polar_${raw.id}`,
    userId,
    provider: 'polar',
    providerActivityId: String(raw.id),
    sportType: raw.sport || raw.detailed_sport_info || 'unknown',
    startTime: raw.start_time,
    endTime: new Date(new Date(raw.start_time).getTime() + dur * 1000).toISOString(),
    durationSeconds: dur,
    distanceMeters: raw.distance,
    caloriesKcal: raw.calories,
    avgHeartRateBpm: raw.heart_rate?.average,
    maxHeartRateBpm: raw.heart_rate?.maximum,
    rawPayload: raw,
  };
}
