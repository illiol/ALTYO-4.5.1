import { ActivityRecord, AthleteProfile, GoalItem, PlannedSession, WellnessEntry } from '../types/altyo';
import { computeTrackHash } from '../lib/gpxParser';

export const DEMO_USER_ID = 'demo-athlete-isolated';

export const DEMO_PROFILE: AthleteProfile = {
  id: DEMO_USER_ID,
  email: 'demo.athlete@altyo.app',
  fullName: 'Camille Laurent (Compte Démo)',
  isDemo: true,
  primarySport: 'trail',
  level: 'intermediaire',
  weeklyHoursTarget: 7,
  maxHr: 186,
  restingHr: 48,
  vmaKmh: 16.5,
  ftpWatts: 265,
  coachStyle: 'analytique',
  equipment: 'Montre GPS multi-bandes, bâtons carbone'
};

export const DEMO_ACTIVITIES: ActivityRecord[] = [
  {
    id: 'demo_act_1',
    userId: DEMO_USER_ID,
    title: 'Boucle Crêtes & Sentiers (Démo)',
    sport: 'trail',
    date: new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10),
    durationSec: 6420,
    distanceKm: 16.8,
    elevationGainM: 940,
    elevationLossM: 940,
    maxEleM: 2180,
    minEleM: 1240,
    avgPaceMinPerKm: 6.37,
    avgSpeedKmh: 9.4,
    avgHr: 152,
    maxHr: 176,
    avgCadence: 168,
    calories: 1180,
    trainingLoad: 129,
    source: 'demo',
    hash: computeTrackHash(
      [
        { lat: 44.565, lon: 6.495, ele: 1240 },
        { lat: 44.595, lon: 6.525, ele: 2180 }
      ],
      'demo-1'
    ),
    points: [
      { lat: 44.565, lon: 6.495, ele: 1240, hr: 132 },
      { lat: 44.573, lon: 6.504, ele: 1560, hr: 151 },
      { lat: 44.584, lon: 6.515, ele: 1920, hr: 164 },
      { lat: 44.595, lon: 6.525, ele: 2180, hr: 174 },
      { lat: 44.586, lon: 6.536, ele: 1790, hr: 149 },
      { lat: 44.575, lon: 6.518, ele: 1460, hr: 142 },
      { lat: 44.565, lon: 6.495, ele: 1240, hr: 136 }
    ],
    splits: [
      { km: 1, distanceKm: 1, durationSec: 395, paceMinPerKm: 6.58, elevDiffM: 140, effortPaceMinPerKm: 2.74 },
      { km: 2, distanceKm: 1, durationSec: 420, paceMinPerKm: 7.0, elevDiffM: 185, effortPaceMinPerKm: 2.45 },
      { km: 3, distanceKm: 1, durationSec: 340, paceMinPerKm: 5.67, elevDiffM: -120, effortPaceMinPerKm: 5.67 }
    ]
  },
  {
    id: 'demo_act_2',
    userId: DEMO_USER_ID,
    title: 'Sortie Endurance Col & Vallée (Démo)',
    sport: 'road_cycling',
    date: new Date(Date.now() - 5 * 86400000).toISOString().slice(0, 10),
    durationSec: 7800,
    distanceKm: 58.4,
    elevationGainM: 1120,
    elevationLossM: 1120,
    maxEleM: 1890,
    minEleM: 910,
    avgSpeedKmh: 26.9,
    avgHr: 144,
    maxHr: 169,
    avgPower: 218,
    avgCadence: 88,
    calories: 1540,
    trainingLoad: 155,
    source: 'demo',
    hash: 'demo-cycle-2',
    points: [
      { lat: 44.56, lon: 6.49, ele: 910, hr: 130 },
      { lat: 44.54, lon: 6.56, ele: 1420, hr: 152 },
      { lat: 44.51, lon: 6.62, ele: 1890, hr: 165 },
      { lat: 44.56, lon: 6.49, ele: 910, hr: 135 }
    ],
    splits: []
  }
];

export const DEMO_SESSIONS: PlannedSession[] = [
  {
    id: 'demo_sess_1',
    userId: DEMO_USER_ID,
    date: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    sport: 'trail',
    title: 'Endurance fondamentale vallonnée',
    sessionType: 'EF',
    phase: 'developpement',
    targetDurationMin: 60,
    targetDistanceKm: 10,
    intensityZone: 'Z2',
    targetLoad: 52,
    description: 'Footing souple en aisance respiratoire sur sentier.',
    status: 'planned'
  },
  {
    id: 'demo_sess_2',
    userId: DEMO_USER_ID,
    date: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
    sport: 'ppg',
    title: 'Gainage profond & proprioception',
    sessionType: 'Gainage',
    phase: 'developpement',
    targetDurationMin: 35,
    intensityZone: 'Z1',
    targetLoad: 25,
    description: 'Renforcement des chaînes croisées et stabilité.',
    exercises: ['Planche frontale 3x45s', 'Planche latérale 3x35s/côté', 'Pont fessier unipodal 3x12'],
    status: 'planned'
  }
];

export const DEMO_GOALS: GoalItem[] = [
  {
    id: 'demo_goal_1',
    userId: DEMO_USER_ID,
    category: 'competition',
    sport: 'trail',
    title: 'Trail 42 km / 2600 m D+',
    targetValue: 42,
    currentValue: 28,
    unit: 'km',
    deadline: new Date(Date.now() + 56 * 86400000).toISOString().slice(0, 10),
    completed: false
  },
  {
    id: 'demo_goal_2',
    userId: DEMO_USER_ID,
    category: 'volume',
    sport: 'trail',
    title: 'Dénivelé cumulé mensuel',
    targetValue: 6000,
    currentValue: 3840,
    unit: 'm D+',
    deadline: new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10),
    completed: false
  }
];

export const DEMO_WELLNESS: WellnessEntry = {
  date: new Date().toISOString().slice(0, 10),
  fatigueScore: 4,
  sleepHours: 7.5,
  sleepQuality: 4,
  soreness: 2,
  hydrationLiters: 2.2,
  stressLevel: 2
};
