import { UnifiedActivity } from '../unified_types';

export function normalizeStravaActivity(userId: string, raw: any): UnifiedActivity {
  return {
    id: `strava_${raw.id}`,
    userId,
    provider: 'strava',
    providerActivityId: String(raw.id),
    sportType: raw.sport_type || raw.type || 'unknown',
    name: raw.name,
    startTime: raw.start_date,
    endTime: new Date(new Date(raw.start_date).getTime() + (raw.elapsed_time || 0) * 1000).toISOString(),
    durationSeconds: raw.elapsed_time || 0,
    movingTimeSeconds: raw.moving_time,
    distanceMeters: raw.distance,
    elevationGainMeters: raw.total_elevation_gain,
    caloriesKcal: raw.calories,
    avgHeartRateBpm: raw.average_heartrate,
    maxHeartRateBpm: raw.max_heartrate,
    avgPowerWatts: raw.average_watts,
    avgCadence: raw.average_cadence,
    avgSpeedMps: raw.average_speed,
    rawPayload: raw,
  };
}

export async function fetchStravaActivities(accessToken: string, afterUnix?: number): Promise<any[]> {
  const url = new URL('https://www.strava.com/api/v3/athlete/activities');
  url.searchParams.set('per_page', '50');
  if (afterUnix) url.searchParams.set('after', String(afterUnix));
  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`Strava API error: ${res.status}`);
  return res.json();
}
