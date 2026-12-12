import { UnifiedActivity, UnifiedDailyBiometrics } from '../unified_types';

export function normalizeFitbitActivity(userId: string, raw: any): UnifiedActivity {
  const durSec = Math.round((raw.duration || 0) / 1000);
  return {
    id: `fitbit_${raw.logId}`,
    userId,
    provider: 'fitbit_google_health',
    providerActivityId: String(raw.logId),
    sportType: raw.activityName || 'unknown',
    name: raw.activityName,
    startTime: raw.startTime,
    endTime: new Date(new Date(raw.startTime).getTime() + (raw.duration || 0)).toISOString(),
    durationSeconds: durSec,
    distanceMeters: raw.distance ? raw.distance * 1000 : undefined,
    elevationGainMeters: raw.elevationGain,
    caloriesKcal: raw.calories,
    avgHeartRateBpm: raw.averageHeartRate,
    rawPayload: raw,
  };
}

export function normalizeFitbitDaily(userId: string, date: string, raw: any): UnifiedDailyBiometrics {
  return {
    userId,
    provider: 'fitbit_google_health',
    date,
    restingHeartRateBpm: raw.summary?.restingHeartRate,
    steps: raw.summary?.steps,
    rawPayload: raw,
  };
}
