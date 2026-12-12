import { UnifiedActivity } from '../unified_types';

export function normalizeSuuntoWorkout(userId: string, raw: any): UnifiedActivity {
  const startMs = raw.startTime || 0;
  const durSec = raw.totalTime || 0;
  return {
    id: `suunto_${raw.workoutKey}`,
    userId,
    provider: 'suunto',
    providerActivityId: String(raw.workoutKey),
    sportType: String(raw.activityId || 'unknown'),
    startTime: new Date(startMs).toISOString(),
    endTime: new Date(startMs + durSec * 1000).toISOString(),
    durationSeconds: durSec,
    distanceMeters: raw.totalDistance,
    elevationGainMeters: raw.totalAscent,
    caloriesKcal: raw.energyConsumption ? Math.round(raw.energyConsumption / 4184) : undefined,
    avgHeartRateBpm: raw.hrdata?.avg,
    maxHeartRateBpm: raw.hrdata?.max,
    avgSpeedMps: raw.avgSpeed,
    rawPayload: raw,
  };
}
