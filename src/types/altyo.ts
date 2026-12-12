export type SportId =
  | 'running'
  | 'trail'
  | 'road_cycling'
  | 'mtb'
  | 'gravel'
  | 'swimming'
  | 'triathlon'
  | 'hiking'
  | 'strength'
  | 'fitness'
  | 'ppg'
  | 'endurance_other';

export type CoachStyle = 'encourageant' | 'exigeant' | 'analytique' | 'bienveillant' | 'direct';

export type NavTab =
  | 'accueil'
  | 'plan'
  | 'activites'
  | 'forme'
  | 'profil';

export interface AthleteProfile {
  id: string;
  email: string;
  fullName: string;
  isDemo: boolean;
  primarySport: SportId;
  level: 'debutant' | 'intermediaire' | 'avance' | 'expert';
  weeklyHoursTarget: number;
  maxHr?: number;
  restingHr?: number;
  vmaKmh?: number;
  ftpWatts?: number;
  coachStyle: CoachStyle;
  physicalLimitations?: string;
  equipment?: string;
}

export interface TrackPoint {
  lat: number;
  lon: number;
  ele: number;
  hr?: number;
  cad?: number;
  power?: number;
  time?: string;
}

export interface KmSplit {
  km: number;
  distanceKm: number;
  durationSec: number;
  paceMinPerKm: number;
  elevDiffM: number;
  effortPaceMinPerKm: number;
}

export interface ActivityRecord {
  id: string;
  userId: string;
  title: string;
  sport: SportId;
  date: string;
  durationSec: number;
  distanceKm: number;
  elevationGainM: number;
  elevationLossM: number;
  maxEleM: number;
  minEleM: number;
  avgPaceMinPerKm?: number;
  avgSpeedKmh: number;
  avgHr?: number;
  maxHr?: number;
  avgPower?: number;
  avgCadence?: number;
  calories?: number;
  trainingLoad: number;
  source: 'gpx' | 'tcx' | 'demo' | 'garmin' | 'strava' | 'polar' | 'coros' | 'suunto' | 'wahoo' | 'fitbit' | 'health_connect' | 'apple_health';
  hash: string;
  points: TrackPoint[];
  splits: KmSplit[];
}

export interface PlannedSession {
  id: string;
  userId: string;
  programId?: string;
  date: string; // YYYY-MM-DD
  sport: SportId;
  title: string;
  sessionType: string;
  phase: 'developpement' | 'allegee' | 'affutage' | 'recuperation' | 'competition';
  targetDurationMin: number;
  targetDistanceKm?: number;
  intensityZone: 'Z1' | 'Z2' | 'Z3' | 'Z4' | 'Z5';
  targetLoad: number;
  description: string;
  exercises?: string[];
  status: 'planned' | 'completed' | 'missed' | 'rest';
  completedActivityId?: string;
}

export interface TrainingProgram {
  id: string;
  userId: string;
  title: string;
  sport: SportId;
  level: string;
  experienceYears: number;
  goalDescription: string;
  goalDate: string;
  daysPerWeek: number;
  weeklyHours: number;
  preferences: string;
  equipment: string;
  constraints: string;
  limitations: string;
  milestones: { date: string; label: string }[];
  createdAt: string;
}

export interface GoalItem {
  id: string;
  userId: string;
  category: 'distance' | 'temps' | 'progression' | 'volume' | 'regularite' | 'competition';
  sport: SportId;
  title: string;
  targetValue: number;
  currentValue: number;
  unit: string;
  deadline: string;
  completed: boolean;
}

export interface CoachRecommendation {
  id: string;
  userId: string;
  createdAt: string;
  style: CoachStyle;
  activityId?: string;
  summary: string;
  rationale: string;
  proposedAction: {
    type: 'reduce_volume' | 'increase_volume' | 'add_recovery' | 'shift_session' | 'keep_plan';
    label: string;
    targetSessionId?: string;
    deltaDurationMin?: number;
  };
  status: 'pending' | 'accepted' | 'rejected';
}

export interface WearableProviderState {
  id: string;
  name: string;
  oauthSupported: boolean;
  envConfigured: boolean;
  connected: boolean;
  lastSyncAt?: string;
  lastStatus: 'not_configured' | 'disconnected' | 'connected' | 'error';
  message: string;
}

export interface SyncLogEntry {
  id: string;
  timestamp: string;
  provider: string;
  status: 'success' | 'warning' | 'error';
  importedCount: number;
  duplicatesSkipped: number;
  details: string;
}

export interface WellnessEntry {
  date: string;
  fatigueScore: number; // 1 (frais) - 10 (épuisé)
  sleepHours: number;
  sleepQuality: number; // 1-5
  soreness: number; // 1-5
  hydrationLiters: number;
  stressLevel: number; // 1-5
  notes?: string;
}
