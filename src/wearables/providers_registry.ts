import { ProviderConfig, WearableProvider } from './unified_types';

export const WEARABLE_PROVIDERS: Record<WearableProvider, ProviderConfig> = {
  strava: {
    provider: 'strava',
    displayName: 'Strava',
    authType: 'oauth2',
    authUrl: 'https://www.strava.com/oauth/authorize',
    tokenUrl: 'https://www.strava.com/oauth/token',
    apiBaseUrl: 'https://www.strava.com/api/v3',
    scopes: ['read', 'activity:read_all', 'profile:read_all'],
    webhookSupported: true,
    notes: 'OAuth2 + Webhooks (/api/v3/push_subscriptions). BYOO app review required for >1 athlete.'
  },
  garmin: {
    provider: 'garmin',
    displayName: 'Garmin Connect (Health & Activity API)',
    authType: 'oauth2',
    authUrl: 'https://connect.garmin.com/oauth2Confirm',
    tokenUrl: 'https://diauth.garmin.com/di-oauth2-service/oauth/token',
    apiBaseUrl: 'https://apis.garmin.com/wellness-api/rest',
    scopes: ['ACTIVITY_EXPORT', 'HEALTH_EXPORT'],
    webhookSupported: true,
    notes: 'Push/Ping architecture via Garmin Developer Program (FIT files, dailies, sleep, HRV, stress).'
  },
  polar: {
    provider: 'polar',
    displayName: 'Polar AccessLink',
    authType: 'oauth2',
    authUrl: 'https://flow.polar.com/oauth2/authorization',
    tokenUrl: 'https://polarremote.com/v2/oauth2/token',
    apiBaseUrl: 'https://www.polaraccesslink.com/v3',
    scopes: ['accesslink.read_all'],
    webhookSupported: true,
    notes: 'Self-signup developer portal. Must register user via POST /v3/users after OAuth.'
  },
  suunto: {
    provider: 'suunto',
    displayName: 'Suunto Cloud API',
    authType: 'oauth2',
    authUrl: 'https://cloudapi-oauth.suunto.com/oauth/authorize',
    tokenUrl: 'https://cloudapi-oauth.suunto.com/oauth/token',
    apiBaseUrl: 'https://cloudapi.suunto.com/v2',
    scopes: ['workout'],
    webhookSupported: true,
    notes: 'Requires Ocp-Apim-Subscription-Key header alongside Bearer token. Exports FIT/JSON workouts.'
  },
  coros: {
    provider: 'coros',
    displayName: 'COROS Open API',
    authType: 'oauth2',
    authUrl: 'https://open.coros.com/oauth2/authorize',
    tokenUrl: 'https://open.coros.com/oauth2/accesstoken',
    apiBaseUrl: 'https://open.coros.com/v2',
    scopes: ['read'],
    webhookSupported: true,
    notes: 'Partner approval via COROS API Portal. Pushes workout summaries, FIT files, and daily metrics.'
  },
  fitbit_google_health: {
    provider: 'fitbit_google_health',
    displayName: 'Fitbit / Google Health API (Pixel Watch)',
    authType: 'oauth2',
    authUrl: 'https://www.fitbit.com/oauth2/authorize',
    tokenUrl: 'https://api.fitbit.com/oauth2/token',
    apiBaseUrl: 'https://api.fitbit.com/1',
    scopes: ['activity', 'heartrate', 'sleep', 'profile', 'oxygen_saturation', 'respiratory_rate'],
    webhookSupported: true,
    notes: 'Supports PKCE OAuth2 and Subscriber Notifications API. Migrating toward Google Health API.'
  },
  withings: {
    provider: 'withings',
    displayName: 'Withings Health Mate API',
    authType: 'oauth2',
    authUrl: 'https://account.withings.com/oauth2_user/authorize2',
    tokenUrl: 'https://wbsapi.withings.net/v2/oauth2',
    apiBaseUrl: 'https://wbsapi.withings.net',
    scopes: ['user.info', 'user.metrics', 'user.activity', 'user.sleepevents'],
    webhookSupported: true,
    notes: 'Uses action-based POST/GET endpoints (e.g. /v2/measure?action=getworkouts). Watch EU vs US endpoints.'
  },
  oura: {
    provider: 'oura',
    displayName: 'Oura Cloud API v2',
    authType: 'oauth2',
    authUrl: 'https://cloud.ouraring.com/oauth/authorize',
    tokenUrl: 'https://api.ouraring.com/oauth/token',
    apiBaseUrl: 'https://api.ouraring.com/v2/usercollection',
    scopes: ['daily', 'heartrate', 'workout', 'session', 'personal'],
    webhookSupported: true,
    notes: 'Clean REST v2 + Webhook subscriptions. Requires active Oura membership on user account.'
  },
  whoop: {
    provider: 'whoop',
    displayName: 'WHOOP Developer API v1',
    authType: 'oauth2',
    authUrl: 'https://api.prod.whoop.com/oauth/oauth2/auth',
    tokenUrl: 'https://api.prod.whoop.com/oauth/oauth2/token',
    apiBaseUrl: 'https://api.prod.whoop.com/developer/v1',
    scopes: ['read:recovery', 'read:cycles', 'read:sleep', 'read:workout', 'read:profile', 'read:body_measurement'],
    webhookSupported: true,
    notes: 'Standard OAuth2 + Webhooks for strain, recovery, HRV, sleep, and workouts.'
  },
  wahoo: {
    provider: 'wahoo',
    displayName: 'Wahoo Cloud API',
    authType: 'oauth2',
    authUrl: 'https://api.wahooligan.com/oauth/authorize',
    tokenUrl: 'https://api.wahooligan.com/oauth/token',
    apiBaseUrl: 'https://api.wahooligan.com/v1',
    scopes: ['user_read', 'workouts_read', 'offline_data'],
    webhookSupported: true,
    notes: 'Covers Wahoo ELEMNT, RIVAL watches, and KICKR trainers.'
  },
  ultrahuman: {
    provider: 'ultrahuman',
    displayName: 'Ultrahuman Partner API',
    authType: 'oauth2',
    authUrl: 'https://partner.ultrahuman.com/oauth/authorize',
    tokenUrl: 'https://partner.ultrahuman.com/oauth/token',
    apiBaseUrl: 'https://partner.ultrahuman.com/api/v1',
    scopes: ['metrics:read', 'workouts:read'],
    webhookSupported: true,
    notes: 'Covers Ultrahuman Ring AIR metabolic, HRV, sleep, and workout metrics.'
  },
  health_connect: {
    provider: 'health_connect',
    displayName: 'Android Health Connect (On-Device SDK)',
    authType: 'mobile_sdk',
    scopes: [
      'android.permission.health.READ_EXERCISE',
      'android.permission.health.READ_HEART_RATE',
      'android.permission.health.READ_STEPS',
      'android.permission.health.READ_SLEEP',
      'android.permission.health.READ_HEART_RATE_VARIABILITY',
      'android.permission.health.READ_DISTANCE'
    ],
    webhookSupported: false,
    notes: 'On-device Android Jetpack SDK. Aggregates Samsung Health, Xiaomi/Mi Fitness, Amazfit/Zepp, Huawei, Google Fit, Pixel Watch.'
  },
  apple_healthkit: {
    provider: 'apple_healthkit',
    displayName: 'Apple HealthKit (iOS On-Device SDK)',
    authType: 'mobile_sdk',
    scopes: ['HKWorkoutType', 'HKQuantityTypeIdentifierHeartRate', 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN', 'HKCategoryTypeIdentifierSleepAnalysis'],
    webhookSupported: false,
    notes: 'On-device iOS SDK (HKObserverQuery for background delivery). Required for Apple Watch.'
  },
  samsung_health: {
    provider: 'samsung_health',
    displayName: 'Samsung Health (via Health Connect / Privileged SDK)',
    authType: 'mobile_sdk',
    scopes: ['com.samsung.health.exercise', 'com.samsung.health.heart_rate', 'com.samsung.health.sleep'],
    webhookSupported: false,
    notes: 'Recommended integration path is Android Health Connect; direct Samsung Health Data SDK requires partner approval.'
  }
};
