import { UnifiedActivity } from '../unified_types';

export function normalizeCorosWorkout(userId: string, raw: any): UnifiedActivity {
  const startSec = raw.startTime || 0;
  const durSec = raw.duration || 0;
  return {
    id: `coros_${raw.labelId}`,
    userId,
    provider: 'coros',
    providerActivityId: String(raw.labelId),
    sportType: String(raw.sportType || 'unknown'),
    startTime: new Date(startSec * 1000).toISOString(),
    endTime: new Date((startSec + durSec) * 1000).toISOString(),
    durationSeconds: durSec,
    distanceMeters: raw.distance,
    elevationGainMeters: raw.ascent,
    caloriesKcal: raw.calorie,
    avgHeartRateBpm: raw.avgHeartRate,
    maxHeartRateBpm: raw.maxHeartRate,
    avgPowerWatts: raw.avgPower,
    rawPayload: raw,
  };
}
