import { UnifiedActivity, UnifiedDailyBiometrics } from '../unified_types';

export function normalizeOuraWorkout(userId: string, raw: any): UnifiedActivity {
  const start = new Date(raw.start_datetime).getTime();
  const end = new Date(raw.end_datetime).getTime();
  return {
    id: `oura_${raw.id}`,
    userId,
    provider: 'oura',
    providerActivityId: String(raw.id),
    sportType: raw.activity || 'unknown',
    startTime: raw.start_datetime,
    endTime: raw.end_datetime,
    durationSeconds: Math.max(0, Math.round((end - start) / 1000)),
    distanceMeters: raw.distance,
    caloriesKcal: raw.calories,
    rawPayload: raw,
  };
}

export function normalizeWhoopWorkout(userId: string, raw: any): UnifiedActivity {
  const start = new Date(raw.start).getTime();
  const end = new Date(raw.end).getTime();
  return {
    id: `whoop_${raw.id}`,
    userId,
    provider: 'whoop',
    providerActivityId: String(raw.id),
    sportType: String(raw.sport_id || 'unknown'),
    startTime: raw.start,
    endTime: raw.end,
    durationSeconds: Math.max(0, Math.round((end - start) / 1000)),
    distanceMeters: raw.score?.distance_meter,
    elevationGainMeters: raw.score?.altitude_gain_meter,
    caloriesKcal: raw.score?.kilojoule ? Math.round(raw.score.kilojoule / 4.184) : undefined,
    avgHeartRateBpm: raw.score?.average_heart_rate,
    maxHeartRateBpm: raw.score?.max_heart_rate,
    rawPayload: raw,
  };
}

export function normalizeWhoopRecovery(userId: string, date: string, raw: any): UnifiedDailyBiometrics {
  return {
    userId,
    provider: 'whoop',
    date,
    restingHeartRateBpm: raw.score?.resting_heart_rate,
    hrvRmssdMs: raw.score?.hrv_rmssd_milli,
    recoveryOrReadinessScore: raw.score?.recovery_score,
    spo2Percent: raw.score?.spo2_percentage,
    rawPayload: raw,
  };
}

export function normalizeWahooWorkout(userId: string, raw: any): UnifiedActivity {
  const dur = raw.workout_summary?.duration_total_accum || 0;
  return {
    id: `wahoo_${raw.id}`,
    userId,
    provider: 'wahoo',
    providerActivityId: String(raw.id),
    sportType: String(raw.workout_type_id || 'unknown'),
    name: raw.name,
    startTime: raw.starts,
    endTime: new Date(new Date(raw.starts).getTime() + dur * 1000).toISOString(),
    durationSeconds: dur,
    distanceMeters: raw.workout_summary?.distance_accum,
    elevationGainMeters: raw.workout_summary?.ascent_accum,
    caloriesKcal: raw.workout_summary?.calories_accum,
    avgHeartRateBpm: raw.workout_summary?.heart_rate_avg,
    avgPowerWatts: raw.workout_summary?.power_avg,
    rawPayload: raw,
  };
}
