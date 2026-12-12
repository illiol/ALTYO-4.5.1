import { UnifiedActivity, UnifiedDailyBiometrics } from '../unified_types';

export function normalizeGarminActivity(userId: string, raw: any): UnifiedActivity {
  const startSec = raw.startTimeInSeconds || 0;
  const durSec = raw.durationInSeconds || 0;
  return {
    id: `garmin_${raw.summaryId || raw.activityId}`,
    userId,
    provider: 'garmin',
    providerActivityId: String(raw.summaryId || raw.activityId),
    sportType: raw.activityType || 'unknown',
    name: raw.activityName,
    startTime: new Date(startSec * 1000).toISOString(),
    endTime: new Date((startSec + durSec) * 1000).toISOString(),
    durationSeconds: durSec,
    distanceMeters: raw.distanceInMeters,
    elevationGainMeters: raw.totalElevationGainInMeters,
    caloriesKcal: raw.activeKilocalories,
    avgHeartRateBpm: raw.averageHeartRateInBeatsPerMinute,
    maxHeartRateBpm: raw.maxHeartRateInBeatsPerMinute,
    avgSpeedMps: raw.averageSpeedInMetersPerSecond,
    rawPayload: raw,
  };
}

export function normalizeGarminDaily(userId: string, raw: any): UnifiedDailyBiometrics {
  return {
    userId,
    provider: 'garmin',
    date: raw.calendarDate,
    restingHeartRateBpm: raw.restingHeartRateInBeatsPerMinute,
    steps: raw.steps,
    stressLevel: raw.averageStressLevel,
    rawPayload: raw,
  };
}
