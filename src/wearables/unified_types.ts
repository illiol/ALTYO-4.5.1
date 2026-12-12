export type WearableProvider =
  | 'strava'
  | 'garmin'
  | 'polar'
  | 'suunto'
  | 'coros'
  | 'fitbit_google_health'
  | 'withings'
  | 'oura'
  | 'whoop'
  | 'wahoo'
  | 'ultrahuman'
  | 'health_connect'
  | 'apple_healthkit'
  | 'samsung_health';

export interface UnifiedActivity {
  id: string;
  userId: string;
  provider: WearableProvider;
  providerActivityId: string;
  sportType: string;
  name?: string;
  startTime: string; // ISO 8601
  endTime: string;   // ISO 8601
  durationSeconds: number;
  movingTimeSeconds?: number;
  distanceMeters?: number;
  elevationGainMeters?: number;
  caloriesKcal?: number;
  avgHeartRateBpm?: number;
  maxHeartRateBpm?: number;
  avgPowerWatts?: number;
  avgCadence?: number;
  avgSpeedMps?: number;
  rawPayload?: Record<string, unknown>;
}

export interface UnifiedDailyBiometrics {
  userId: string;
  provider: WearableProvider;
  date: string; // YYYY-MM-DD
  restingHeartRateBpm?: number;
  hrvRmssdMs?: number;
  sleepDurationSeconds?: number;
  sleepScore?: number;
  recoveryOrReadinessScore?: number;
  steps?: number;
  spo2Percent?: number;
  stressLevel?: number;
  rawPayload?: Record<string, unknown>;
}

export interface OAuthTokenSet {
  provider: WearableProvider;
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number; // Unix timestamp (seconds)
  scope?: string;
  providerUserId?: string;
}

export interface ProviderConfig {
  provider: WearableProvider;
  displayName: string;
  authType: 'oauth2' | 'oauth1' | 'mobile_sdk';
  authUrl?: string;
  tokenUrl?: string;
  apiBaseUrl?: string;
  scopes: string[];
  webhookSupported: boolean;
  notes: string;
}
