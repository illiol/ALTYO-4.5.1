import { SPORTS_CATALOG } from '../data/sportsCatalog';
import {
  ActivityRecord,
  CoachRecommendation,
  CoachStyle,
  PlannedSession,
  TrainingProgram
} from '../types/altyo';

export function generateTrainingPlan(program: TrainingProgram, existingSessions: PlannedSession[]): PlannedSession[] {
  const catalog = SPORTS_CATALOG[program.sport] || SPORTS_CATALOG.running;
  const start = new Date();
  const targetDate = new Date(program.goalDate);
  const totalDays = Math.max(14, Math.min(112, Math.round((targetDate.getTime() - start.getTime()) / 86400000)));
  const totalWeeks = Math.max(2, Math.ceil(totalDays / 7));

  const generated: PlannedSession[] = [];
  const daysOffsets = [1, 3, 5, 6, 2, 4, 0].slice(0, Math.max(1, Math.min(7, program.daysPerWeek)));

  for (let w = 0; w < totalWeeks; w++) {
    const isTaper = w >= totalWeeks - 1;
    const isDeload = !isTaper && (w + 1) % 4 === 0;
    const phase: PlannedSession['phase'] = isTaper
      ? 'affutage'
      : isDeload
      ? 'allegee'
      : 'developpement';
    const volumeFactor = isTaper ? 0.55 : isDeload ? 0.72 : 1 + Math.min(w * 0.03, 0.18);

    daysOffsets.forEach((dayOffset, idx) => {
      const d = new Date(start);
      d.setDate(start.getDate() + w * 7 + dayOffset);
      const dateIso = d.toISOString().slice(0, 10);

      // Conflit de charge : si une séance existe déjà ce jour-là sur un autre objectif, alléger
      const conflict = existingSessions.some((s) => s.date === dateIso && s.status === 'planned');
      const template = catalog.sessionTypes[idx % catalog.sessionTypes.length];
      const baseMinutes = Math.round(((program.weeklyHours * 60) / program.daysPerWeek) * volumeFactor);
      const durationMin = Math.max(25, Math.round((conflict ? baseMinutes * 0.7 : baseMinutes) / 5) * 5);

      generated.push({
        id: `sess_${program.id}_w${w}_d${idx}`,
        userId: program.userId,
        programId: program.id,
        date: dateIso,
        sport: program.sport,
        title: conflict ? `${template.title} (adapté multi-objectifs)` : template.title,
        sessionType: template.type,
        phase,
        targetDurationMin: durationMin,
        targetDistanceKm:
          program.sport === 'running' || program.sport === 'trail'
            ? Math.round((durationMin / 6.2) * 10) / 10
            : program.sport.includes('cycling') || program.sport === 'gravel'
            ? Math.round((durationMin / 2.4) * 10) / 10
            : undefined,
        intensityZone: isTaper || isDeload ? 'Z2' : template.zone,
        targetLoad: Math.round(durationMin * (template.zone === 'Z5' ? 1.25 : template.zone === 'Z4' ? 1.1 : 0.85)),
        description: template.description,
        exercises: template.exercises,
        status: 'planned'
      });
    });
  }

  return generated;
}

export function rescheduleSessionWithLoadCheck(
  sessions: PlannedSession[],
  sessionId: string,
  newDate: string
): PlannedSession[] {
  const moved = sessions.find((s) => s.id === sessionId);
  if (!moved) return sessions;

  const sameDayLoad = sessions
    .filter((s) => s.id !== sessionId && s.date === newDate && s.status === 'planned')
    .reduce((sum, s) => sum + s.targetLoad, 0);

  return sessions.map((s) => {
    if (s.id === sessionId) {
      const overloaded = sameDayLoad + s.targetLoad > 130;
      const nextDuration = overloaded ? Math.max(25, Math.round(s.targetDurationMin * 0.8)) : s.targetDurationMin;
      const nextZone = overloaded && (s.intensityZone === 'Z4' || s.intensityZone === 'Z5') ? 'Z2' : s.intensityZone;
      const nextLoad = overloaded
        ? Math.round(nextDuration * (nextZone === 'Z5' ? 1.25 : nextZone === 'Z4' ? 1.1 : 0.85))
        : s.targetLoad;
      return {
        ...s,
        date: newDate,
        targetDurationMin: nextDuration,
        intensityZone: nextZone,
        targetLoad: nextLoad,
        description: overloaded
          ? `${s.description} [Charge ajustée automatiquement suite au déplacement sur une journée déjà chargée]`
          : s.description
      };
    }
    return s;
  });
}

export function applyUnavailabilityWindow(
  sessions: PlannedSession[],
  startDate: string,
  endDate: string
): PlannedSession[] {
  const endObj = new Date(endDate);
  let shiftCounter = 1;
  return sessions.map((s) => {
    if (s.status === 'planned' && s.date >= startDate && s.date <= endDate) {
      const nextDate = new Date(endObj);
      nextDate.setDate(endObj.getDate() + shiftCounter);
      shiftCounter += 2;
      return {
        ...s,
        date: nextDate.toISOString().slice(0, 10),
        phase: 'allegee',
        targetDurationMin: Math.max(25, Math.round(s.targetDurationMin * 0.85)),
        description: `${s.description} [Replanifié après période d'indisponibilité]`
      };
    }
    return s;
  });
}

function formatByStyle(style: CoachStyle, coreMessage: string): string {
  switch (style) {
    case 'encourageant':
      return `Super engagement ! ${coreMessage} Continue sur cette dynamique régulière.`;
    case 'exigeant':
      return `Analyse rigoureuse : ${coreMessage} Respecte strictement les zones cibles pour maximiser le rendement.`;
    case 'analytique':
      return `Bilan métrique : ${coreMessage} L'ajustement préserve le ratio charge aiguë / chronique.`;
    case 'bienveillant':
      return `À l'écoute de tes sensations : ${coreMessage} La progression durable passe par l'équilibre effort-récupération.`;
    case 'direct':
      return `${coreMessage}`;
  }
}

export function analyzeCompletedActivity(
  activity: ActivityRecord,
  sessions: PlannedSession[],
  recentActivities: ActivityRecord[],
  style: CoachStyle
): CoachRecommendation {
  const matchingSession = sessions.find(
    (s) => s.status === 'planned' && s.sport === activity.sport && Math.abs(Date.parse(s.date) - Date.parse(activity.date)) <= 2 * 86400000
  );

  const avgRecentLoad =
    recentActivities.slice(0, 5).reduce((acc, a) => acc + a.trainingLoad, 0) /
    Math.max(1, Math.min(5, recentActivities.length));

  const nextPlanned = sessions
    .filter((s) => s.status === 'planned' && s.date >= activity.date)
    .sort((a, b) => a.date.localeCompare(b.date))[0];

  const isOverreaching = activity.trainingLoad > Math.max(95, avgRecentLoad * 1.35);
  const isUnderTarget = matchingSession && activity.durationSec / 60 < matchingSession.targetDurationMin * 0.7;

  let coreSummary = `Séance ${activity.title} (${activity.distanceKm} km, +${activity.elevationGainM} m D+, charge ${activity.trainingLoad}) analysée.`;
  let rationale = matchingSession
    ? `Comparaison avec la séance prévue « ${matchingSession.title} » (${matchingSession.targetDurationMin} min) effectuée.`
    : `Séance libre intégrée au calcul de charge hebdomadaire.`;

  let proposedAction: CoachRecommendation['proposedAction'] = {
    type: 'keep_plan',
    label: 'Maintenir la suite du programme tel quel'
  };

  if (isOverreaching && nextPlanned) {
    coreSummary += ` Charge élevée détectée par rapport à ta moyenne récente (${Math.round(avgRecentLoad)}).`;
    rationale += ` Risque de fatigue accumulée : allègement conseillé sur la prochaine séance.`;
    proposedAction = {
      type: 'reduce_volume',
      label: `Alléger « ${nextPlanned.title} » (-20% durée, passage en Z2)`,
      targetSessionId: nextPlanned.id,
      deltaDurationMin: -Math.round(nextPlanned.targetDurationMin * 0.2)
    };
  } else if (isUnderTarget && nextPlanned) {
    coreSummary += ` Volume réalisé inférieur de plus de 30% au prévu.`;
    rationale += ` Rééquilibrage progressif proposé sans surcharge brutale.`;
    proposedAction = {
      type: 'increase_volume',
      label: `Allonger légèrement « ${nextPlanned.title} » (+10 min endurance)`,
      targetSessionId: nextPlanned.id,
      deltaDurationMin: 10
    };
  } else {
    coreSummary += ` Exécution cohérente avec ton niveau de forme actuel.`;
  }

  return {
    id: `rec_${Date.now()}`,
    userId: activity.userId,
    createdAt: new Date().toISOString(),
    style,
    activityId: activity.id,
    summary: formatByStyle(style, coreSummary),
    rationale,
    proposedAction,
    status: 'pending'
  };
}
