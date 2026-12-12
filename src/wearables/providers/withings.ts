import { UnifiedActivity } from '../unified_types';

export function normalizeWithingsWorkout(userId: string, raw: any): UnifiedActivity {
  const startSec = raw.startdate || 0;
  const endSec = raw.enddate || startSec;
  return {
    id: `withings_${raw.id || startSec}`,
    userId,
    provider: 'withings',
    providerActivityId: String(raw.id || startSec),
    sportType: String(raw.category || 'unknown'),
    startTime: new Date(startSec * 1000).toISOString(),
    endTime: new Date(endSec * 1000).toISOString(),
    durationSeconds: endSec - startSec,
    distanceMeters: raw.data?.distance,
    elevationGainMeters: raw.data?.elevation,
    caloriesKcal: raw.data?.calories,
    avgHeartRateBpm: raw.data?.hr_average,
    maxHeartRateBpm: raw.data?.hr_max,
    rawPayload: raw,
  };
}
