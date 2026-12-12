import { supabase, isCloudConfigured } from './supabase';
import {
  ActivityRecord,
  AthleteProfile,
  GoalItem,
  PlannedSession,
  TrainingProgram
} from '../types/altyo';

export interface CloudWorkspaceSnapshot {
  profile?: Partial<AthleteProfile>;
  activities: ActivityRecord[];
  sessions: PlannedSession[];
  programs: TrainingProgram[];
  goals: GoalItem[];
}

export function canSyncCloud(profile: AthleteProfile): boolean {
  return Boolean(isCloudConfigured && supabase && !profile.isDemo && !profile.id.startsWith('local_'));
}

export async function syncProfileToCloud(profile: AthleteProfile): Promise<void> {
  if (!canSyncCloud(profile) || !supabase) return;
  try {
    await supabase.from('altyo_profiles').upsert({
      id: profile.id,
      email: profile.email,
      full_name: profile.fullName,
      primary_sport: profile.primarySport,
      level: profile.level,
      weekly_hours_target: profile.weeklyHoursTarget,
      max_hr: profile.maxHr ?? null,
      resting_hr: profile.restingHr ?? null,
      vma_kmh: profile.vmaKmh ?? null,
      ftp_watts: profile.ftpWatts ?? null,
      coach_style: profile.coachStyle,
      physical_limitations: profile.physicalLimitations ?? null,
      equipment: profile.equipment ?? null,
      updated_at: new Date().toISOString()
    });
  } catch {
    // Offline fallback preserved silently
  }
}

export async function pushActivitiesToCloud(profile: AthleteProfile, activities: ActivityRecord[]): Promise<void> {
  if (!canSyncCloud(profile) || !supabase || activities.length === 0) return;
  try {
    const rows = activities.map((a) => ({
      user_id: profile.id,
      title: a.title,
      sport: a.sport,
      activity_date: a.date,
      duration_sec: a.durationSec,
      distance_km: a.distanceKm,
      elevation_gain_m: a.elevationGainM,
      elevation_loss_m: a.elevationLossM,
      max_ele_m: a.maxEleM,
      min_ele_m: a.minEleM,
      avg_speed_kmh: a.avgSpeedKmh,
      avg_hr: a.avgHr ?? null,
      avg_power: a.avgPower ?? null,
      training_load: a.trainingLoad,
      source: a.source,
      track_hash: a.hash,
      points: a.points,
      splits: a.splits
    }));
    await supabase.from('altyo_activities').upsert(rows, { onConflict: 'user_id,track_hash' });
  } catch {
    // Offline fallback preserved silently
  }
}

export async function pushSessionsToCloud(profile: AthleteProfile, sessions: PlannedSession[]): Promise<void> {
  if (!canSyncCloud(profile) || !supabase || sessions.length === 0) return;
  try {
    const rows = sessions.map((s) => ({
      id: s.id.length === 36 ? s.id : undefined,
      user_id: profile.id,
      session_date: s.date,
      sport: s.sport,
      title: s.title,
      session_type: s.sessionType,
      phase: s.phase,
      target_duration_min: s.targetDurationMin,
      target_distance_km: s.targetDistanceKm ?? null,
      intensity_zone: s.intensityZone,
      target_load: s.targetLoad,
      status: s.status
    }));
    await supabase.from('altyo_sessions').upsert(rows);
  } catch {
    // Offline fallback preserved silently
  }
}

export async function pullWorkspaceFromCloud(profile: AthleteProfile): Promise<CloudWorkspaceSnapshot | null> {
  if (!canSyncCloud(profile) || !supabase) return null;
  try {
    const [profRes, actRes, sessRes, goalRes] = await Promise.all([
      supabase.from('altyo_profiles').select('*').eq('id', profile.id).maybeSingle(),
      supabase.from('altyo_activities').select('*').eq('user_id', profile.id).order('activity_date', { ascending: false }),
      supabase.from('altyo_sessions').select('*').eq('user_id', profile.id).order('session_date', { ascending: true }),
      supabase.from('altyo_goals').select('*').eq('user_id', profile.id)
    ]);

    const mappedActivities: ActivityRecord[] = (actRes.data || []).map((row: any) => ({
      id: row.id,
      userId: row.user_id,
      title: row.title,
      sport: row.sport,
      date: row.activity_date,
      durationSec: Number(row.duration_sec || 0),
      distanceKm: Number(row.distance_km || 0),
      elevationGainM: Number(row.elevation_gain_m || 0),
      elevationLossM: Number(row.elevation_loss_m || 0),
      maxEleM: Number(row.max_ele_m || 0),
      minEleM: Number(row.min_ele_m || 0),
      avgSpeedKmh: Number(row.avg_speed_kmh || 0),
      avgHr: row.avg_hr ?? undefined,
      avgPower: row.avg_power ?? undefined,
      trainingLoad: Number(row.training_load || 0),
      source: row.source || 'gpx',
      hash: row.track_hash,
      points: Array.isArray(row.points) ? row.points : [],
      splits: Array.isArray(row.splits) ? row.splits : []
    }));

    const mappedSessions: PlannedSession[] = (sessRes.data || []).map((row: any) => ({
      id: row.id,
      userId: row.user_id,
      programId: row.program_id ?? undefined,
      date: row.session_date,
      sport: row.sport,
      title: row.title,
      sessionType: row.session_type || 'EF',
      phase: row.phase || 'developpement',
      targetDurationMin: Number(row.target_duration_min || 45),
      targetDistanceKm: row.target_distance_km ? Number(row.target_distance_km) : undefined,
      intensityZone: row.intensity_zone || 'Z2',
      targetLoad: Number(row.target_load || 40),
      description: row.title,
      status: row.status || 'planned'
    }));

    const mappedGoals: GoalItem[] = (goalRes.data || []).map((row: any) => ({
      id: row.id,
      userId: row.user_id,
      category: row.category || 'volume',
      sport: row.sport,
      title: row.title,
      targetValue: Number(row.target_value || 0),
      currentValue: Number(row.current_value || 0),
      unit: row.unit || 'km',
      deadline: row.deadline || '',
      completed: Boolean(row.completed)
    }));

    const pData = profRes.data;
    const mappedProfile: Partial<AthleteProfile> | undefined = pData
      ? {
          fullName: pData.full_name || profile.fullName,
          primarySport: pData.primary_sport || profile.primarySport,
          level: pData.level || profile.level,
          weeklyHoursTarget: Number(pData.weekly_hours_target || profile.weeklyHoursTarget),
          maxHr: pData.max_hr ?? profile.maxHr,
          restingHr: pData.resting_hr ?? profile.restingHr,
          vmaKmh: pData.vma_kmh ? Number(pData.vma_kmh) : profile.vmaKmh,
          ftpWatts: pData.ftp_watts ?? profile.ftpWatts,
          coachStyle: pData.coach_style || profile.coachStyle
        }
      : undefined;

    return {
      profile: mappedProfile,
      activities: mappedActivities,
      sessions: mappedSessions,
      programs: [],
      goals: mappedGoals
    };
  } catch {
    return null;
  }
}

export function applyActivitiesToGoals(goals: GoalItem[], newActivities: ActivityRecord[]): GoalItem[] {
  if (!goals.length || !newActivities.length) return goals;
  return goals.map((goal) => {
    if (goal.completed) return goal;
    let delta = 0;
    for (const act of newActivities) {
      if (goal.sport !== act.sport && goal.category !== 'volume') continue;
      const unitLower = goal.unit.toLowerCase();
      if (unitLower.includes('km')) {
        delta += act.distanceKm;
      } else if (unitLower.includes('d+') || unitLower === 'm') {
        delta += act.elevationGainM;
      } else if (unitLower === 'h' || unitLower.includes('heure')) {
        delta += act.durationSec / 3600;
      } else if (unitLower.includes('séance') || unitLower.includes('sortie')) {
        delta += 1;
      }
    }
    if (delta <= 0) return goal;
    const nextVal = Math.round((goal.currentValue + delta) * 10) / 10;
    return {
      ...goal,
      currentValue: nextVal,
      completed: nextVal >= goal.targetValue
    };
  });
}
