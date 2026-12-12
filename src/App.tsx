import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Bot,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Cloud,
  CloudOff,
  Compass,
  Download,
  Dumbbell,
  Flame,
  HeartPulse,
  Home,
  LogOut,
  Map as MapIcon,
  Mountain,
  Play,
  Plus,
  RefreshCw,
  Shield,
  Sliders,
  Sparkles,
  Target,
  Trash2,
  Upload,
  User,
  Watch,
  X
} from 'lucide-react';
import {
  ActivityRecord,
  AthleteProfile,
  CoachRecommendation,
  CoachStyle,
  GoalItem,
  NavTab,
  PlannedSession,
  SportId,
  TrainingProgram,
  WellnessEntry
} from './types/altyo';
import { SPORTS_CATALOG, getSportById } from './data/sportsCatalog';
import { buildDemoWorkspace } from './data/demoAccount';
import { parseActivityFile } from './lib/gpxParser';
import {
  computeTrainingMetrics,
  generateAdaptiveRecommendation,
  generateMultiWeekProgram,
  generateSessionLibrary
} from './lib/coachingEngine';
import {
  applyActivitiesToGoals,
  canSyncCloud,
  pullWorkspaceFromCloud,
  pushActivitiesToCloud,
  pushSessionsToCloud,
  syncProfileToCloud
} from './lib/cloudSync';
import { AuthGate } from './components/AuthGate';
import { Map2D3DView } from './components/Map2D3DView';
import { WearableConnectionsPanel } from './components/WearableConnectionsPanel';
import { supabase } from './lib/supabase';

interface UserWorkspace {
  profile: AthleteProfile;
  activities: ActivityRecord[];
  sessions: PlannedSession[];
  programs: TrainingProgram[];
  goals: GoalItem[];
  recommendations: CoachRecommendation[];
  wellness: WellnessEntry[];
}

const SESSION_USER_KEY = 'altyo_v4_current_user';
const workspaceStorageKey = (userId: string) => `altyo_v4_workspace_${userId}`;

function createEmptyWorkspace(profile: AthleteProfile): UserWorkspace {
  const today = new Date().toISOString().slice(0, 10);
  return {
    profile,
    activities: [],
    sessions: [],
    programs: [],
    goals: [],
    recommendations: [],
    wellness: [
      {
        date: today,
        fatigueScore: 3,
        sleepHours: 7.5,
        sleepQuality: 4,
        soreness: 2,
        hydrationLiters: 2.0,
        stressLevel: 2
      }
    ]
  };
}

function formatDuration(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h}h${String(m).padStart(2, '0')}`;
  return `${m} min`;
}

export function App() {
  const [currentUser, setCurrentUser] = useState<AthleteProfile | null>(() => {
    try {
      const raw = localStorage.getItem(SESSION_USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const [workspace, setWorkspace] = useState<UserWorkspace | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('accueil');

  // Sub-views inside the 5 ergonomic tabs
  const [planSubView, setPlanSubView] = useState<'calendrier' | 'generateur' | 'bibliotheque'>('calendrier');
  const [activitesSubView, setActivitesSubView] = useState<'historique' | 'carte3d'>('historique');
  const [formeSubView, setFormeSubView] = useState<'coach' | 'charge' | 'bienetre'>('coach');
  const [profilSubView, setProfilSubView] = useState<'athlete' | 'montres' | 'donnees'>('athlete');

  // Interactive states
  const [selectedActivityId, setSelectedActivityId] = useState<string>('');
  const [replayActivityId, setReplayActivityId] = useState<string>('');
  const [importBanner, setImportBanner] = useState<string>('');
  const [cloudStatus, setCloudStatus] = useState<'local' | 'syncing' | 'synced'>('local');

  // Manual Activity Modal
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualSport, setManualSport] = useState<SportId>('running');
  const [manualDate, setManualDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [manualDurationMin, setManualDurationMin] = useState(45);
  const [manualDistanceKm, setManualDistanceKm] = useState(8);
  const [manualElevGain, setManualElevGain] = useState(120);
  const [manualAvgHr, setManualAvgHr] = useState(145);

  // Program generator form
  const [progTitle, setProgTitle] = useState('Préparation Trail & Endurance');
  const [progSport, setProgSport] = useState<SportId>('trail');
  const [progLevel, setProgLevel] = useState('intermediaire');
  const [progExpYears, setProgExpYears] = useState(3);
  const [progGoalDesc, setProgGoalDesc] = useState('Terminer un trail de montagne avec aisance');
  const [progGoalDate, setProgGoalDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 56);
    return d.toISOString().slice(0, 10);
  });
  const [progDays, setProgDays] = useState(4);
  const [progHours, setProgHours] = useState(6);
  const [progPrefs, setProgPrefs] = useState('Sorties longues le week-end, côtes et renforcement');
  const [progEquip, setProgEquip] = useState('Montre GPS, bâtons, tapis');
  const [progConstraints, setProgConstraints] = useState('Disponible 45min en semaine, 2h30 le dimanche');
  const [progLimitations, setProgLimitations] = useState('');

  // Library filter
  const [libSportFilter, setLibSportFilter] = useState<SportId | 'all'>('all');

  // Goal form
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newGoalSport, setNewGoalSport] = useState<SportId>('trail');
  const [newGoalCat, setNewGoalCat] = useState<GoalItem['category']>('distance');
  const [newGoalTarget, setNewGoalTarget] = useState(100);
  const [newGoalUnit, setNewGoalUnit] = useState('km');
  const [newGoalDeadline, setNewGoalDeadline] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 2);
    return d.toISOString().slice(0, 10);
  });

  // Wellness form
  const [fatigueScore, setFatigueScore] = useState(3);
  const [sleepHours, setSleepHours] = useState(7.5);
  const [sleepQuality, setSleepQuality] = useState(4);
  const [soreness, setSoreness] = useState(2);
  const [hydrationLiters, setHydrationLiters] = useState(2.2);
  const [stressLevel, setStressLevel] = useState(2);
  const [wellnessNotes, setWellnessNotes] = useState('');

  // Privacy modal
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  // Load workspace when user changes + pull cloud if configured
  useEffect(() => {
    if (!currentUser) {
      setWorkspace(null);
      return;
    }
    localStorage.setItem(SESSION_USER_KEY, JSON.stringify(currentUser));

    let initialWs: UserWorkspace;
    if (currentUser.isDemo) {
      const demo = buildDemoWorkspace();
      initialWs = {
        profile: demo.profile,
        activities: demo.activities,
        sessions: demo.sessions,
        programs: demo.programs,
        goals: demo.goals,
        recommendations: demo.recommendations,
        wellness: demo.wellness
      };
    } else {
      const key = workspaceStorageKey(currentUser.id);
      const raw = localStorage.getItem(key);
      if (raw) {
        try {
          initialWs = JSON.parse(raw);
        } catch {
          initialWs = createEmptyWorkspace(currentUser);
        }
      } else {
        initialWs = createEmptyWorkspace(currentUser);
      }
    }

    setWorkspace(initialWs);
    if (initialWs.activities[0]) {
      setSelectedActivityId(initialWs.activities[0].id);
      setReplayActivityId(initialWs.activities[0].id);
    }

    if (canSyncCloud(currentUser)) {
      setCloudStatus('syncing');
      pullWorkspaceFromCloud(currentUser)
        .then((remote) => {
          if (remote) {
            setWorkspace((prev) => {
              if (!prev) return prev;
              const existingHashes = new Set(prev.activities.map((a) => a.hash));
              const mergedActivities = [
                ...prev.activities,
                ...remote.activities.filter((a) => !existingHashes.has(a.hash))
              ].sort((a, b) => b.date.localeCompare(a.date));

              const existingSessionIds = new Set(prev.sessions.map((s) => s.id));
              const mergedSessions = [
                ...prev.sessions,
                ...remote.sessions.filter((s) => !existingSessionIds.has(s.id))
              ].sort((a, b) => a.date.localeCompare(b.date));

              return {
                ...prev,
                profile: remote.profile ? { ...prev.profile, ...remote.profile } : prev.profile,
                activities: mergedActivities,
                sessions: mergedSessions,
                goals: remote.goals.length > 0 ? remote.goals : prev.goals
              };
            });
          }
          setCloudStatus('synced');
        })
        .catch(() => setCloudStatus('local'));
    } else {
      setCloudStatus('local');
    }
  }, [currentUser]);

  // Persist workspace locally for real accounts
  useEffect(() => {
    if (!workspace || !currentUser || currentUser.isDemo) return;
    localStorage.setItem(workspaceStorageKey(currentUser.id), JSON.stringify(workspace));
  }, [workspace, currentUser]);

  const handleEnterDemo = () => {
    const demo = buildDemoWorkspace();
    setCurrentUser(demo.profile);
    setActiveTab('accueil');
  };

  const handleAuthenticated = (profile: AthleteProfile) => {
    setCurrentUser(profile);
    setActiveTab('accueil');
  };

  const handleLogout = async () => {
    if (supabase && currentUser && !currentUser.isDemo) {
      await supabase.auth.signOut().catch(() => {});
    }
    localStorage.removeItem(SESSION_USER_KEY);
    setCurrentUser(null);
    setWorkspace(null);
  };

  const metrics = useMemo(() => {
    if (!workspace) return null;
    return computeTrainingMetrics(workspace.activities);
  }, [workspace]);

  const readinessScore = useMemo(() => {
    if (!workspace || !metrics) return 80;
    const latestW = workspace.wellness[0];
    const fatiguePenalty = latestW ? (latestW.fatigueScore - 1) * 4 : 8;
    const sleepBonus = latestW ? Math.min(10, Math.max(-10, (latestW.sleepHours - 7) * 5)) : 0;
    const tsbBonus = Math.max(-15, Math.min(12, metrics.tsb * 0.5));
    return Math.round(Math.max(25, Math.min(99, 82 - fatiguePenalty + sleepBonus + tsbBonus)));
  }, [workspace, metrics]);

  const handleGpxFilesUpload = async (files: FileList | null) => {
    if (!files || !workspace) return;
    const existingHashes = new Set(workspace.activities.map((a) => a.hash));
    const added: ActivityRecord[] = [];
    let skipped = 0;

    for (const file of Array.from(files)) {
      const content = await file.text();
      const parsed = await parseActivityFile(
        content,
        file.name,
        workspace.profile.id,
        workspace.profile.primarySport
      );
      if (parsed) {
        if (existingHashes.has(parsed.hash)) {
          skipped++;
        } else {
          existingHashes.add(parsed.hash);
          added.push(parsed);
        }
      }
    }

    if (added.length > 0) {
      const latestRec = generateAdaptiveRecommendation(
        workspace.profile.id,
        workspace.profile.coachStyle,
        added[0],
        [...added, ...workspace.activities],
        workspace.sessions
      );
      const updatedGoals = applyActivitiesToGoals(workspace.goals, added);

      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              activities: [...added, ...prev.activities].sort((a, b) => b.date.localeCompare(a.date)),
              goals: updatedGoals,
              recommendations: [latestRec, ...prev.recommendations]
            }
          : prev
      );
      setSelectedActivityId(added[0].id);
      setReplayActivityId(added[0].id);

      if (canSyncCloud(workspace.profile)) {
        setCloudStatus('syncing');
        pushActivitiesToCloud(workspace.profile, added).finally(() => setCloudStatus('synced'));
      }
    }

    setImportBanner(
      `${added.length} activité(s) importée(s)${skipped > 0 ? ` • ${skipped} doublon(s) ignoré(s)` : ''}.`
    );
    setTimeout(() => setImportBanner(''), 5000);
  };

  const handleWearableActivitiesImported = (newActs: ActivityRecord[]): { imported: number; duplicates: number } => {
    if (!workspace) return { imported: 0, duplicates: 0 };
    const existingHashes = new Set(workspace.activities.map((a) => a.hash));
    const unique: ActivityRecord[] = [];
    let duplicates = 0;

    for (const act of newActs) {
      if (existingHashes.has(act.hash)) {
        duplicates++;
      } else {
        existingHashes.add(act.hash);
        unique.push(act);
      }
    }

    if (unique.length > 0) {
      const rec = generateAdaptiveRecommendation(
        workspace.profile.id,
        workspace.profile.coachStyle,
        unique[0],
        [...unique, ...workspace.activities],
        workspace.sessions
      );
      const updatedGoals = applyActivitiesToGoals(workspace.goals, unique);

      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              activities: [...unique, ...prev.activities].sort((a, b) => b.date.localeCompare(a.date)),
              goals: updatedGoals,
              recommendations: [rec, ...prev.recommendations]
            }
          : prev
      );
      setSelectedActivityId(unique[0].id);
      setReplayActivityId(unique[0].id);

      if (canSyncCloud(workspace.profile)) {
        setCloudStatus('syncing');
        pushActivitiesToCloud(workspace.profile, unique).finally(() => setCloudStatus('synced'));
      }
    }
    return { imported: unique.length, duplicates };
  };

  const handleSaveManualActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace) return;
    const durationSec = Math.max(60, manualDurationMin * 60);
    const avgSpeedKmh = manualDistanceKm > 0 ? Math.round((manualDistanceKm / (durationSec / 3600)) * 10) / 10 : 0;
    const trainingLoad = Math.round((durationSec / 60) * 0.85 + manualElevGain * 0.04);
    const newAct: ActivityRecord = {
      id: `act_manual_${Date.now()}`,
      userId: workspace.profile.id,
      title: manualTitle.trim() || `Séance ${getSportById(manualSport).label}`,
      sport: manualSport,
      date: `${manualDate}T09:00:00Z`,
      durationSec,
      distanceKm: Number(manualDistanceKm) || 0,
      elevationGainM: Number(manualElevGain) || 0,
      elevationLossM: Number(manualElevGain) || 0,
      maxEleM: 0,
      minEleM: 0,
      avgSpeedKmh,
      avgHr: Number(manualAvgHr) || undefined,
      trainingLoad,
      source: 'demo',
      hash: `manual_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      points: [],
      splits: []
    };

    const rec = generateAdaptiveRecommendation(
      workspace.profile.id,
      workspace.profile.coachStyle,
      newAct,
      [newAct, ...workspace.activities],
      workspace.sessions
    );
    const updatedGoals = applyActivitiesToGoals(workspace.goals, [newAct]);

    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            activities: [newAct, ...prev.activities].sort((a, b) => b.date.localeCompare(a.date)),
            goals: updatedGoals,
            recommendations: [rec, ...prev.recommendations]
          }
        : prev
    );
    if (canSyncCloud(workspace.profile)) {
      pushActivitiesToCloud(workspace.profile, [newAct]);
    }
    setShowManualModal(false);
    setManualTitle('');
    setImportBanner('Séance manuelle ajoutée et analysée par le coach.');
    setTimeout(() => setImportBanner(''), 4000);
  };

  const handleGenerateProgram = (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace) return;
    const { program, sessions } = generateMultiWeekProgram({
      userId: workspace.profile.id,
      title: progTitle,
      sport: progSport,
      level: progLevel,
      experienceYears: progExpYears,
      goalDescription: progGoalDesc,
      goalDate: progGoalDate,
      daysPerWeek: progDays,
      weeklyHours: progHours,
      preferences: progPrefs,
      equipment: progEquip,
      constraints: progConstraints,
      limitations: progLimitations
    });

    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            programs: [program, ...prev.programs],
            sessions: [...prev.sessions, ...sessions].sort((a, b) => a.date.localeCompare(b.date))
          }
        : prev
    );

    if (canSyncCloud(workspace.profile)) {
      pushSessionsToCloud(workspace.profile, sessions);
    }
    setPlanSubView('calendrier');
    setImportBanner(`Programme "${program.title}" généré (${sessions.length} séances planifiées).`);
    setTimeout(() => setImportBanner(''), 4500);
  };

  const handleApplyRecommendation = (rec: CoachRecommendation, accept: boolean) => {
    if (!workspace) return;
    setWorkspace((prev) => {
      if (!prev) return prev;
      let updatedSessions = [...prev.sessions];
      if (accept && rec.proposedAction.targetSessionId) {
        updatedSessions = updatedSessions.map((s) => {
          if (s.id !== rec.proposedAction.targetSessionId) return s;
          if (rec.proposedAction.type === 'add_recovery') {
            return {
              ...s,
              title: `Récupération : ${s.title}`,
              intensityZone: 'Z1',
              targetDurationMin: Math.max(25, Math.round(s.targetDurationMin * 0.7)),
              targetLoad: Math.round(s.targetLoad * 0.6)
            };
          }
          if (rec.proposedAction.type === 'reduce_volume' || rec.proposedAction.type === 'increase_volume') {
            const delta = rec.proposedAction.deltaDurationMin || 0;
            return {
              ...s,
              targetDurationMin: Math.max(20, s.targetDurationMin + delta),
              targetLoad: Math.max(15, s.targetLoad + Math.round(delta * 0.8))
            };
          }
          return s;
        });
      }
      return {
        ...prev,
        sessions: updatedSessions,
        recommendations: prev.recommendations.map((r) =>
          r.id === rec.id ? { ...r, status: accept ? 'accepted' : 'rejected' } : r
        )
      };
    });
  };

  const handleToggleSessionStatus = (sessionId: string) => {
    if (!workspace) return;
    setWorkspace((prev) => {
      if (!prev) return prev;
      const updated = prev.sessions.map((s) =>
        s.id === sessionId ? { ...s, status: s.status === 'completed' ? 'planned' : 'completed' } : s
      );
      if (canSyncCloud(prev.profile)) {
        pushSessionsToCloud(prev.profile, updated);
      }
      return { ...prev, sessions: updated };
    });
  };

  const handleAddLibrarySessionToTomorrow = (tpl: PlannedSession) => {
    if (!workspace) return;
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const cloned: PlannedSession = {
      ...tpl,
      id: `sess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: workspace.profile.id,
      date: tomorrow.toISOString().slice(0, 10),
      status: 'planned'
    };
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            sessions: [...prev.sessions, cloned].sort((a, b) => a.date.localeCompare(b.date))
          }
        : prev
    );
    if (canSyncCloud(workspace.profile)) {
      pushSessionsToCloud(workspace.profile, [cloned]);
    }
    setPlanSubView('calendrier');
    setImportBanner(`Séance "${tpl.title}" ajoutée au planning de demain.`);
    setTimeout(() => setImportBanner(''), 3500);
  };

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace || !newGoalTitle.trim()) return;
    const g: GoalItem = {
      id: `goal_${Date.now()}`,
      userId: workspace.profile.id,
      category: newGoalCat,
      sport: newGoalSport,
      title: newGoalTitle.trim(),
      targetValue: Number(newGoalTarget) || 50,
      currentValue: 0,
      unit: newGoalUnit,
      deadline: newGoalDeadline,
      completed: false
    };
    setWorkspace((prev) => (prev ? { ...prev, goals: [g, ...prev.goals] } : prev));
    setNewGoalTitle('');
  };

  const handleSaveWellness = (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace) return;
    const today = new Date().toISOString().slice(0, 10);
    const entry: WellnessEntry = {
      date: today,
      fatigueScore,
      sleepHours,
      sleepQuality,
      soreness,
      hydrationLiters,
      stressLevel,
      notes: wellnessNotes
    };
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            wellness: [entry, ...prev.wellness.filter((w) => w.date !== today)]
          }
        : prev
    );
    setImportBanner('Journal bien-être enregistré et score de fraîcheur mis à jour.');
    setTimeout(() => setImportBanner(''), 3500);
  };

  const handleExportBackupJson = () => {
    if (!workspace) return;
    const blob = new Blob([JSON.stringify(workspace, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `altyo-backup-${workspace.profile.fullName.toLowerCase().replace(/\s+/g, '-')}-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackupJson = async (files: FileList | null) => {
    if (!files || !files[0] || !workspace) return;
    try {
      const text = await files[0].text();
      const parsed = JSON.parse(text) as Partial<UserWorkspace>;
      if (!Array.isArray(parsed.activities) || !Array.isArray(parsed.sessions)) {
        setImportBanner('Fichier de sauvegarde ALTYO invalide.');
        return;
      }
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              activities: parsed.activities || prev.activities,
              sessions: parsed.sessions || prev.sessions,
              programs: parsed.programs || prev.programs,
              goals: parsed.goals || prev.goals,
              wellness: parsed.wellness || prev.wellness
            }
          : prev
      );
      setImportBanner('Sauvegarde JSON restaurée avec succès.');
      setTimeout(() => setImportBanner(''), 4000);
    } catch {
      setImportBanner('Impossible de lire le fichier JSON.');
    }
  };

  const sessionLibrary = useMemo(() => {
    if (!workspace) return [];
    const all = generateSessionLibrary(workspace.profile.id);
    if (libSportFilter === 'all') return all;
    return all.filter((s) => s.sport === libSportFilter);
  }, [workspace, libSportFilter]);

  if (!currentUser || !workspace || !metrics) {
    return <AuthGate onAuthenticated={handleAuthenticated} onEnterDemo={handleEnterDemo} />;
  }

  const pendingRecs = workspace.recommendations.filter((r) => r.status === 'pending');
  const todayStr = new Date().toISOString().slice(0, 10);
  const nextSession =
    workspace.sessions.find((s) => s.status === 'planned' && s.date >= todayStr) ||
    workspace.sessions.find((s) => s.status === 'planned') ||
    null;
  const selectedActivity =
    workspace.activities.find((a) => a.id === selectedActivityId) || workspace.activities[0] || null;

  const navItems: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'accueil', label: 'Accueil', icon: <Home className="w-5 h-5" /> },
    { id: 'plan', label: 'Plan', icon: <Calendar className="w-5 h-5" /> },
    { id: 'activites', label: 'Activités', icon: <Activity className="w-5 h-5" /> },
    {
      id: 'forme',
      label: 'Forme & Coach',
      icon: <Bot className="w-5 h-5" />,
      badge: pendingRecs.length > 0 ? pendingRecs.length : undefined
    },
    { id: 'profil', label: 'Profil', icon: <User className="w-5 h-5" /> }
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-24">
      {/* Header épuré & tactile */}
      <header className="sticky top-0 z-30 bg-slate-950/90 backdrop-blur border-b border-slate-800 px-4 py-3 safe-top">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Mountain className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold tracking-tight text-base">ALTYO</span>
                {workspace.profile.isDemo && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-medium">
                    Mode Démo
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 truncate max-w-[160px] sm:max-w-xs">
                {workspace.profile.fullName} • {getSportById(workspace.profile.primarySport).label}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              title={
                cloudStatus === 'synced'
                  ? 'Synchronisé avec Supabase'
                  : cloudStatus === 'syncing'
                  ? 'Synchronisation en cours...'
                  : 'Stockage local hors-ligne'
              }
              className="hidden sm:inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-800 text-slate-400"
            >
              {cloudStatus === 'local' ? (
                <><CloudOff className="w-3.5 h-3.5 text-slate-500" /> Hors-ligne</>
              ) : (
                <><Cloud className="w-3.5 h-3.5 text-emerald-400" /> Cloud</>
              )}
            </span>

            <input
              ref={fileInputRef}
              type="file"
              accept=".gpx,.tcx"
              multiple
              className="hidden"
              onChange={(e) => handleGpxFilesUpload(e.target.files)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>GPX / TCX</span>
            </button>
          </div>
        </div>
      </header>

      {importBanner && (
        <div className="max-w-5xl mx-auto px-4 pt-3">
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-300 flex items-center justify-between gap-2">
            <span>{importBanner}</span>
            <button type="button" onClick={() => setImportBanner('')} className="text-emerald-200 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <main className="max-w-5xl mx-auto px-4 py-5 space-y-5">
        {/* ==================== 1. ACCUEIL (COCKPIT DU JOUR) ==================== */}
        {activeTab === 'accueil' && (
          <div className="space-y-5">
            {/* Hero Séance du jour + Indice de fraîcheur */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/40 border border-slate-800 p-5 flex flex-col justify-between space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-emerald-400 font-semibold">
                      Prochaine séance planifiée
                    </span>
                    {nextSession ? (
                      <>
                        <h2 className="text-xl font-bold mt-1">{nextSession.title}</h2>
                        <p className="text-xs text-slate-400 mt-1">
                          {nextSession.date} • {getSportById(nextSession.sport).label} • {nextSession.targetDurationMin} min • Zone {nextSession.intensityZone}
                        </p>
                      </>
                    ) : (
                      <>
                        <h2 className="text-lg font-bold mt-1">Aucune séance prévue</h2>
                        <p className="text-xs text-slate-400 mt-1">
                          Générez un plan personnalisé ou importez une sortie GPS pour démarrer.
                        </p>
                      </>
                    )}
                  </div>
                  {nextSession && (
                    <span className="px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
                      {nextSession.phase}
                    </span>
                  )}
                </div>

                {nextSession && (
                  <p className="text-xs text-slate-300 leading-relaxed">{nextSession.description}</p>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  {nextSession ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleToggleSessionStatus(nextSession.id)}
                        className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Valider la séance
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('plan');
                          setPlanSubView('calendrier');
                        }}
                        className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium"
                      >
                        Voir l’agenda
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('plan');
                        setPlanSubView('generateur');
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Sparkles className="w-4 h-4" /> Créer mon programme
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowManualModal(true)}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" /> Séance manuelle
                  </button>
                </div>
              </div>

              {/* Indice de préparation & Forme */}
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 flex flex-col justify-between space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">État de forme</span>
                  <HeartPulse className="w-4 h-4 text-emerald-400" />
                </div>
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-bold text-emerald-400">{readinessScore}</span>
                    <span className="text-xs text-slate-400">/ 100</span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1">
                    {readinessScore >= 75
                      ? 'Excellente fraîcheur : prêt pour une séance clé.'
                      : readinessScore >= 55
                      ? 'Forme équilibrée : privilégiez l’endurance.'
                      : 'Fatigue accumulée : récupération recommandée.'}
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-[11px]">
                  <div>
                    <div className="text-slate-500">Fitness</div>
                    <div className="font-semibold text-sky-400">{metrics.ctl}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Fatigue</div>
                    <div className="font-semibold text-amber-400">{metrics.atl}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Forme TSB</div>
                    <div className="font-semibold text-emerald-400">
                      {metrics.tsb > 0 ? `+${metrics.tsb}` : metrics.tsb}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 4 KPIs synthétiques */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
                <span className="text-xs text-slate-400">Volume 7 jours</span>
                <div className="text-xl font-bold mt-1">{metrics.weeklyDistanceKm} km</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {metrics.weeklyHours} h • +{metrics.weeklyElevGainM} m D+
                </div>
              </div>

              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
                <span className="text-xs text-slate-400">Ratio ACWR</span>
                <div className="text-xl font-bold mt-1 text-emerald-400">{metrics.acwr}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {metrics.acwr > 1.35 ? 'Charge élevée' : metrics.acwr < 0.8 ? 'Sous-charge' : 'Zone optimale'}
                </div>
              </div>

              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
                <span className="text-xs text-slate-400">Séances</span>
                <div className="text-xl font-bold mt-1">{workspace.activities.length}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {workspace.sessions.filter((s) => s.status === 'completed').length} validées au plan
                </div>
              </div>

              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
                <span className="text-xs text-slate-400">Coach IA</span>
                <div className="text-xl font-bold mt-1 text-amber-400">{pendingRecs.length}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {pendingRecs.length > 0 ? 'Ajustement à valider' : 'Plan à jour'}
                </div>
              </div>
            </div>

            {/* Alerte Coach IA si recommandation en attente */}
            {pendingRecs.length > 0 && (
              <div className="rounded-2xl bg-slate-900 border border-amber-500/40 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-amber-300 font-semibold text-sm">
                    <Bot className="w-4 h-4" />
                    <span>Proposition d’ajustement du Coach ({workspace.profile.coachStyle})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('forme');
                      setFormeSubView('coach');
                    }}
                    className="text-xs text-slate-400 hover:text-white flex items-center gap-0.5"
                  >
                    Tout voir <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">{pendingRecs[0].summary}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleApplyRecommendation(pendingRecs[0], true)}
                    className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> Appliquer ({pendingRecs[0].proposedAction.label})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyRecommendation(pendingRecs[0], false)}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
                  >
                    Ignorer
                  </button>
                </div>
              </div>
            )}

            {/* Dernière activité GPS + Objectifs actifs */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Dernière activité</h3>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('activites');
                      setActivitesSubView('historique');
                    }}
                    className="text-xs text-emerald-400 hover:underline"
                  >
                    Historique complet
                  </button>
                </div>
                {workspace.activities[0] ? (
                  <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm">{workspace.activities[0].title}</span>
                      <span className="text-[11px] text-slate-400">{workspace.activities[0].date.slice(0, 10)}</span>
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs text-slate-300">
                      <span>{workspace.activities[0].distanceKm} km</span>
                      <span>• {formatDuration(workspace.activities[0].durationSec)}</span>
                      <span>• +{workspace.activities[0].elevationGainM} m</span>
                      <span>• Charge {workspace.activities[0].trainingLoad}</span>
                    </div>
                    {workspace.activities[0].points.length >= 2 && (
                      <button
                        type="button"
                        onClick={() => {
                          setReplayActivityId(workspace.activities[0].id);
                          setActiveTab('activites');
                          setActivitesSubView('carte3d');
                        }}
                        className="mt-1 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-medium inline-flex items-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5" /> Lancer le Replay 3D
                      </button>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Aucune activité enregistrée.</p>
                )}
              </div>

              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Objectifs actifs</h3>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('profil');
                      setProfilSubView('donnees');
                    }}
                    className="text-xs text-emerald-400 hover:underline"
                  >
                    Gérer
                  </button>
                </div>
                {workspace.goals.length === 0 ? (
                  <p className="text-xs text-slate-500">Aucun objectif défini pour le moment.</p>
                ) : (
                  <div className="space-y-2.5">
                    {workspace.goals.slice(0, 3).map((g) => {
                      const pct = Math.min(100, Math.round((g.currentValue / Math.max(1, g.targetValue)) * 100));
                      return (
                        <div key={g.id} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-medium truncate pr-2">{g.title}</span>
                            <span className="text-slate-400 shrink-0">
                              {g.currentValue} / {g.targetValue} {g.unit}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== 2. PLAN (CALENDRIER / GÉNÉRATEUR / BIBLIOTHÈQUE) ==================== */}
        {activeTab === 'plan' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800 w-full sm:w-auto">
                {(
                  [
                    { id: 'calendrier', label: 'Agenda' },
                    { id: 'generateur', label: 'Générer Plan' },
                    { id: 'bibliotheque', label: 'Séances types' }
                  ] as const
                ).map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setPlanSubView(sub.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                      planSubView === sub.id ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            </div>

            {planSubView === 'calendrier' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold">Séances planifiées ({workspace.sessions.length})</h2>
                  <button
                    type="button"
                    onClick={() => setPlanSubView('generateur')}
                    className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-1"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Nouveau programme
                  </button>
                </div>

                {workspace.sessions.length === 0 ? (
                  <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 text-center space-y-3">
                    <p className="text-xs text-slate-400">
                      Votre agenda d’entraînement est vierge. Générez un plan sur-mesure ou piochez dans les séances types.
                    </p>
                    <button
                      type="button"
                      onClick={() => setPlanSubView('generateur')}
                      className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs"
                    >
                      Créer mon programme
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {workspace.sessions.map((s) => (
                      <div
                        key={s.id}
                        className="rounded-2xl bg-slate-900 border border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono text-emerald-400">{s.date}</span>
                            <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                              {getSportById(s.sport).label}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-slate-800 text-amber-300">
                              {s.intensityZone}
                            </span>
                            <span className="text-slate-500 capitalize">{s.phase}</span>
                          </div>
                          <h3 className="font-semibold text-sm">{s.title}</h3>
                          <p className="text-xs text-slate-400">{s.description}</p>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                          <div className="text-right text-xs">
                            <div className="font-semibold">{s.targetDurationMin} min</div>
                            <div className="text-slate-500">Charge {s.targetLoad}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleSessionStatus(s.id)}
                            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                              s.status === 'completed'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            {s.status === 'completed' ? 'Fait' : 'Valider'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {planSubView === 'generateur' && (
              <form
                onSubmit={handleGenerateProgram}
                className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-emerald-400" />
                  <h2 className="text-base font-bold">Générateur de programme multisport périodisé</h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-300 font-medium">Nom du programme</span>
                    <input
                      type="text"
                      value={progTitle}
                      onChange={(e) => setProgTitle(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-slate-300 font-medium">Sport principal</span>
                    <select
                      value={progSport}
                      onChange={(e) => setProgSport(e.target.value as SportId)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800"
                    >
                      {SPORTS_CATALOG.map((sp) => (
                        <option key={sp.id} value={sp.id}>
                          {sp.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-slate-300 font-medium">Niveau actuel</span>
                    <select
                      value={progLevel}
                      onChange={(e) => setProgLevel(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800"
                    >
                      <option value="debutant">Débutant</option>
                      <option value="intermediaire">Intermédiaire</option>
                      <option value="avance">Avancé</option>
                      <option value="expert">Expert</option>
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-slate-300 font-medium">Date de l’objectif</span>
                    <input
                      type="date"
                      value={progGoalDate}
                      onChange={(e) => setProgGoalDate(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-slate-300 font-medium">Séances / semaine ({progDays})</span>
                    <input
                      type="range"
                      min={2}
                      max={7}
                      value={progDays}
                      onChange={(e) => setProgDays(Number(e.target.value))}
                      className="w-full accent-emerald-500"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-slate-300 font-medium">Volume hebdo cible ({progHours} h)</span>
                    <input
                      type="range"
                      min={2}
                      max={20}
                      step={0.5}
                      value={progHours}
                      onChange={(e) => setProgHours(Number(e.target.value))}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-300 font-medium">Objectif précis</span>
                    <input
                      type="text"
                      value={progGoalDesc}
                      onChange={(e) => setProgGoalDesc(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-slate-300 font-medium">Équipement disponible</span>
                    <input
                      type="text"
                      value={progEquip}
                      onChange={(e) => setProgEquip(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-slate-300 font-medium">Contraintes horaires</span>
                    <input
                      type="text"
                      value={progConstraints}
                      onChange={(e) => setProgConstraints(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-slate-300 font-medium">Limitations physiques / blessures</span>
                    <input
                      type="text"
                      value={progLimitations}
                      onChange={(e) => setProgLimitations(e.target.value)}
                      placeholder="Ex: sensibilité genou droit..."
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4" /> Générer mon plan complet
                </button>
              </form>
            )}

            {planSubView === 'bibliotheque' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h2 className="text-base font-bold">Bibliothèque de séances structurées</h2>
                  <select
                    value={libSportFilter}
                    onChange={(e) => setLibSportFilter(e.target.value as SportId | 'all')}
                    className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs"
                  >
                    <option value="all">Tous les sports (12)</option>
                    {SPORTS_CATALOG.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {sessionLibrary.map((tpl) => (
                    <div
                      key={tpl.id}
                      className="rounded-2xl bg-slate-900 border border-slate-800 p-4 flex flex-col justify-between space-y-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300">
                            {getSportById(tpl.sport).label}
                          </span>
                          <span className="text-slate-400">
                            {tpl.targetDurationMin} min • {tpl.intensityZone}
                          </span>
                        </div>
                        <h3 className="font-semibold text-sm">{tpl.title}</h3>
                        <p className="text-xs text-slate-400">{tpl.description}</p>
                        {tpl.exercises && tpl.exercises.length > 0 && (
                          <ul className="text-[11px] text-slate-300 list-disc pl-4 pt-1 space-y-0.5">
                            {tpl.exercises.map((ex, i) => (
                              <li key={i}>{ex}</li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAddLibrarySessionToTomorrow(tpl)}
                        className="w-full py-2 rounded-xl bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 text-xs font-semibold transition flex items-center justify-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" /> Planifier pour demain
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== 3. ACTIVITÉS (HISTORIQUE & CARTE 2D/3D) ==================== */}
        {activeTab === 'activites' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setActivitesSubView('historique')}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
                    activitesSubView === 'historique'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Journal & Splits ({workspace.activities.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActivitesSubView('carte3d')}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
                    activitesSubView === 'carte3d'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" /> Carte & Replay 3D
                </button>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowManualModal(true)}
                  className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Saisie manuelle
                </button>
              </div>
            </div>

            {activitesSubView === 'historique' && (
              <div className="space-y-4">
                {workspace.activities.length === 0 ? (
                  <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 text-center space-y-3">
                    <p className="text-xs text-slate-400">
                      Aucune activité enregistrée. Importez un fichier .GPX/.TCX ou saisissez une séance manuellement.
                    </p>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" /> Importer un fichier GPX / TCX
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="space-y-2.5">
                      {workspace.activities.map((act) => {
                        const isSelected = selectedActivity?.id === act.id;
                        return (
                          <div
                            key={act.id}
                            onClick={() => setSelectedActivityId(act.id)}
                            className={`rounded-2xl border p-4 cursor-pointer transition space-y-2 ${
                              isSelected
                                ? 'bg-slate-900 border-emerald-500/60'
                                : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 text-xs">
                                  {getSportById(act.sport).label}
                                </span>
                                <h3 className="font-semibold text-sm">{act.title}</h3>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-slate-400">{act.date.slice(0, 10)}</span>
                                {act.points.length >= 2 && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setReplayActivityId(act.id);
                                      setActivitesSubView('carte3d');
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-medium flex items-center gap-1"
                                  >
                                    <Play className="w-3 h-3" /> 3D
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs text-slate-300 pt-1">
                              <div>
                                <span className="text-slate-500">Dist :</span> <strong>{act.distanceKm} km</strong>
                              </div>
                              <div>
                                <span className="text-slate-500">Durée :</span>{' '}
                                <strong>{formatDuration(act.durationSec)}</strong>
                              </div>
                              <div>
                                <span className="text-slate-500">D+ :</span> <strong>+{act.elevationGainM} m</strong>
                              </div>
                              <div>
                                <span className="text-slate-500">Vit :</span> <strong>{act.avgSpeedKmh} km/h</strong>
                              </div>
                              <div>
                                <span className="text-slate-500">Charge :</span> <strong>{act.trainingLoad}</strong>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {selectedActivity && selectedActivity.splits.length > 0 && (
                      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2">
                        <h3 className="text-sm font-semibold">
                          Temps de passage par km — {selectedActivity.title}
                        </h3>
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs text-left">
                            <thead className="text-slate-400 border-b border-slate-800">
                              <tr>
                                <th className="py-2">Km</th>
                                <th className="py-2">Allure</th>
                                <th className="py-2">Allure effort</th>
                                <th className="py-2">Dénivelé</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/60">
                              {selectedActivity.splits.map((sp) => (
                                <tr key={sp.km}>
                                  <td className="py-1.5 font-mono">{sp.km}</td>
                                  <td className="py-1.5">{sp.paceMinPerKm.toFixed(2)} min/km</td>
                                  <td className="py-1.5 text-emerald-400">
                                    {sp.effortPaceMinPerKm.toFixed(2)} min/km
                                  </td>
                                  <td className="py-1.5">
                                    {sp.elevDiffM > 0 ? `+${sp.elevDiffM} m` : `${sp.elevDiffM} m`}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {activitesSubView === 'carte3d' && (
              <Map2D3DView activities={workspace.activities} selectedActivityId={replayActivityId} />
            )}
          </div>
        )}

        {/* ==================== 4. FORME & COACH (COACH IA / CHARGE / BIEN-ÊTRE) ==================== */}
        {activeTab === 'forme' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800 w-full sm:w-auto">
              {(
                [
                  { id: 'coach', label: 'Coach IA' },
                  { id: 'charge', label: 'Charge & Stats' },
                  { id: 'bienetre', label: 'Bien-être' }
                ] as const
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setFormeSubView(sub.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                    formeSubView === sub.id ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>

            {formeSubView === 'coach' && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold flex items-center gap-2">
                      <Bot className="w-4 h-4 text-emerald-400" /> Style de coaching actif
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Adapte automatiquement le ton et les ajustements de charge après chaque sortie.
                    </p>
                  </div>
                  <select
                    value={workspace.profile.coachStyle}
                    onChange={(e) => {
                      const style = e.target.value as CoachStyle;
                      setWorkspace((prev) =>
                        prev ? { ...prev, profile: { ...prev.profile, coachStyle: style } } : prev
                      );
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                  >
                    <option value="bienveillant">Bienveillant</option>
                    <option value="encourageant">Encourageant</option>
                    <option value="analytique">Analytique</option>
                    <option value="exigeant">Exigeant</option>
                    <option value="direct">Direct</option>
                  </select>
                </div>

                {workspace.recommendations.length === 0 ? (
                  <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 text-center text-xs text-slate-400">
                    Importez ou saisissez une séance pour déclencher l’analyse adaptative du Coach ALTYO.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {workspace.recommendations.map((rec) => (
                      <div key={rec.id} className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-emerald-400 capitalize">Coach {rec.style}</span>
                          <span className="text-slate-500">{rec.createdAt.slice(0, 10)}</span>
                        </div>
                        <p className="text-sm font-medium text-slate-100">{rec.summary}</p>
                        <p className="text-xs text-slate-400">{rec.rationale}</p>

                        {rec.status === 'pending' ? (
                          <div className="flex gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleApplyRecommendation(rec, true)}
                              className="px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-semibold flex items-center gap-1"
                            >
                              <Check className="w-3.5 h-3.5" /> Accepter ({rec.proposedAction.label})
                            </button>
                            <button
                              type="button"
                              onClick={() => handleApplyRecommendation(rec, false)}
                              className="px-3.5 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs"
                            >
                              Refuser
                            </button>
                          </div>
                        ) : (
                          <div className="text-xs text-slate-500">
                            Statut : {rec.status === 'accepted' ? 'Appliquée au planning' : 'Ignorée'}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {formeSubView === 'charge' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
                    <span className="text-xs text-slate-400">CTL (Fitness 42j)</span>
                    <div className="text-2xl font-bold text-sky-400 mt-1">{metrics.ctl}</div>
                  </div>
                  <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
                    <span className="text-xs text-slate-400">ATL (Fatigue 7j)</span>
                    <div className="text-2xl font-bold text-amber-400 mt-1">{metrics.atl}</div>
                  </div>
                  <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
                    <span className="text-xs text-slate-400">TSB (Fraîcheur)</span>
                    <div className="text-2xl font-bold text-emerald-400 mt-1">
                      {metrics.tsb > 0 ? `+${metrics.tsb}` : metrics.tsb}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
                    <span className="text-xs text-slate-400">Ratio ACWR</span>
                    <div className="text-2xl font-bold mt-1">{metrics.acwr}</div>
                  </div>
                </div>

                <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                  <h3 className="text-sm font-semibold">Répartition des intensités cardio</h3>
                  <div className="space-y-2 text-xs">
                    {(['Z1', 'Z2', 'Z3', 'Z4', 'Z5'] as const).map((zone) => {
                      const pct = metrics.zoneDistribution[zone];
                      return (
                        <div key={zone} className="space-y-1">
                          <div className="flex justify-between">
                            <span>Zone {zone}</span>
                            <span className="font-mono">{pct}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                            <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {formeSubView === 'bienetre' && (
              <div className="space-y-4">
                <form
                  onSubmit={handleSaveWellness}
                  className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4 text-xs"
                >
                  <h2 className="text-base font-bold">Journal bien-être & récupération du jour</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="space-y-1">
                      <span>Fatigue ressentie : {fatigueScore}/10</span>
                      <input
                        type="range"
                        min={1}
                        max={10}
                        value={fatigueScore}
                        onChange={(e) => setFatigueScore(Number(e.target.value))}
                        className="w-full accent-emerald-500"
                      />
                    </label>
                    <label className="space-y-1">
                      <span>Sommeil : {sleepHours} h</span>
                      <input
                        type="range"
                        min={3}
                        max={12}
                        step={0.5}
                        value={sleepHours}
                        onChange={(e) => setSleepHours(Number(e.target.value))}
                        className="w-full accent-emerald-500"
                      />
                    </label>
                    <label className="space-y-1">
                      <span>Qualité sommeil : {sleepQuality}/5</span>
                      <input
                        type="range"
                        min={1}
                        max={5}
                        value={sleepQuality}
                        onChange={(e) => setSleepQuality(Number(e.target.value))}
                        className="w-full accent-emerald-500"
                      />
                    </label>
                    <label className="space-y-1">
                      <span>Courbatures : {soreness}/5</span>
                      <input
                        type="range"
                        min={1}
                        max={5}
                        value={soreness}
                        onChange={(e) => setSoreness(Number(e.target.value))}
                        className="w-full accent-emerald-500"
                      />
                    </label>
                    <label className="space-y-1">
                      <span>Hydratation : {hydrationLiters} L</span>
                      <input
                        type="range"
                        min={0.5}
                        max={5}
                        step={0.25}
                        value={hydrationLiters}
                        onChange={(e) => setHydrationLiters(Number(e.target.value))}
                        className="w-full accent-emerald-500"
                      />
                    </label>
                    <label className="space-y-1">
                      <span>Stress : {stressLevel}/5</span>
                      <input
                        type="range"
                        min={1}
                        max={5}
                        value={stressLevel}
                        onChange={(e) => setStressLevel(Number(e.target.value))}
                        className="w-full accent-emerald-500"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span>Notes / sensations</span>
                    <input
                      type="text"
                      value={wellnessNotes}
                      onChange={(e) => setWellnessNotes(e.target.value)}
                      placeholder="Ex: Jambes légères après sortie en montagne..."
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800"
                    />
                  </label>

                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-semibold"
                  >
                    Enregistrer mon état du jour
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {/* ==================== 5. PROFIL (ATHLÈTE / MONTRES / OBJECTIFS & SAUVEGARDE) ==================== */}
        {activeTab === 'profil' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800 w-full sm:w-auto">
              {(
                [
                  { id: 'athlete', label: 'Mon Profil' },
                  { id: 'montres', label: 'Montres & Apps' },
                  { id: 'donnees', label: 'Objectifs & Backup' }
                ] as const
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setProfilSubView(sub.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                    profilSubView === sub.id ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>

            {profilSubView === 'athlete' && (
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4 text-xs">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold">Paramètres physiologiques & préférences</h2>
                  <button
                    type="button"
                    onClick={() => {
                      if (canSyncCloud(workspace.profile)) {
                        setCloudStatus('syncing');
                        syncProfileToCloud(workspace.profile).finally(() => setCloudStatus('synced'));
                      }
                      setImportBanner('Profil athlète sauvegardé.');
                      setTimeout(() => setImportBanner(''), 3000);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold"
                  >
                    Sauvegarder
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="space-y-1">
                    <span className="text-slate-400">Nom affiché</span>
                    <input
                      type="text"
                      value={workspace.profile.fullName}
                      onChange={(e) =>
                        setWorkspace((prev) =>
                          prev ? { ...prev, profile: { ...prev.profile, fullName: e.target.value } } : prev
                        )
                      }
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-slate-400">Sport principal</span>
                    <select
                      value={workspace.profile.primarySport}
                      onChange={(e) =>
                        setWorkspace((prev) =>
                          prev
                            ? { ...prev, profile: { ...prev.profile, primarySport: e.target.value as SportId } }
                            : prev
                        )
                      }
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800"
                    >
                      {SPORTS_CATALOG.map((sp) => (
                        <option key={sp.id} value={sp.id}>
                          {sp.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-slate-400">FC Max (bpm)</span>
                    <input
                      type="number"
                      value={workspace.profile.maxHr || ''}
                      placeholder="188"
                      onChange={(e) =>
                        setWorkspace((prev) =>
                          prev
                            ? { ...prev, profile: { ...prev.profile, maxHr: Number(e.target.value) || undefined } }
                            : prev
                        )
                      }
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-slate-400">FC Repos (bpm)</span>
                    <input
                      type="number"
                      value={workspace.profile.restingHr || ''}
                      placeholder="50"
                      onChange={(e) =>
                        setWorkspace((prev) =>
                          prev
                            ? {
                                ...prev,
                                profile: { ...prev.profile, restingHr: Number(e.target.value) || undefined }
                              }
                            : prev
                        )
                      }
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-slate-400">VMA (km/h)</span>
                    <input
                      type="number"
                      step="0.1"
                      value={workspace.profile.vmaKmh || ''}
                      placeholder="16.5"
                      onChange={(e) =>
                        setWorkspace((prev) =>
                          prev
                            ? {
                                ...prev,
                                profile: { ...prev.profile, vmaKmh: Number(e.target.value) || undefined }
                              }
                            : prev
                        )
                      }
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-slate-400">FTP Cyclisme (Watts)</span>
                    <input
                      type="number"
                      value={workspace.profile.ftpWatts || ''}
                      placeholder="260"
                      onChange={(e) =>
                        setWorkspace((prev) =>
                          prev
                            ? {
                                ...prev,
                                profile: { ...prev.profile, ftpWatts: Number(e.target.value) || undefined }
                              }
                            : prev
                        )
                      }
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800"
                    />
                  </label>
                </div>

                <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowPrivacyModal(true)}
                    className="text-slate-400 hover:text-white flex items-center gap-1.5"
                  >
                    <Shield className="w-4 h-4 text-emerald-400" /> Politique de confidentialité & RGPD
                  </button>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="px-4 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 font-semibold flex items-center gap-1.5"
                  >
                    <LogOut className="w-4 h-4" /> Changer de compte / Déconnexion
                  </button>
                </div>
              </div>
            )}

            {profilSubView === 'montres' && (
              <WearableConnectionsPanel
                userId={workspace.profile.id}
                primarySport={workspace.profile.primarySport}
                onActivitiesImported={handleWearableActivitiesImported}
              />
            )}

            {profilSubView === 'donnees' && (
              <div className="space-y-4">
                <form
                  onSubmit={handleAddGoal}
                  className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3 text-xs"
                >
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <Target className="w-4 h-4 text-emerald-400" /> Ajouter un objectif (mise à jour auto à chaque sortie)
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <input
                      type="text"
                      placeholder="Ex: Cumuler 150 km ce mois"
                      value={newGoalTitle}
                      onChange={(e) => setNewGoalTitle(e.target.value)}
                      className="sm:col-span-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800"
                    />
                    <select
                      value={newGoalSport}
                      onChange={(e) => setNewGoalSport(e.target.value as SportId)}
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800"
                    >
                      {SPORTS_CATALOG.map((sp) => (
                        <option key={sp.id} value={sp.id}>
                          {sp.label}
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        value={newGoalTarget}
                        onChange={(e) => setNewGoalTarget(Number(e.target.value))}
                        className="w-24 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800"
                      />
                      <select
                        value={newGoalUnit}
                        onChange={(e) => setNewGoalUnit(e.target.value)}
                        className="flex-1 px-2 py-2 rounded-xl bg-slate-950 border border-slate-800"
                      >
                        <option value="km">km</option>
                        <option value="m D+">m D+</option>
                        <option value="h">heures</option>
                        <option value="séances">séances</option>
                      </select>
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold"
                  >
                    Créer l’objectif
                  </button>
                </form>

                {workspace.goals.length > 0 && (
                  <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                    <h3 className="text-sm font-semibold">Mes objectifs</h3>
                    <div className="space-y-3">
                      {workspace.goals.map((g) => {
                        const pct = Math.min(100, Math.round((g.currentValue / Math.max(1, g.targetValue)) * 100));
                        return (
                          <div key={g.id} className="space-y-1 text-xs">
                            <div className="flex justify-between items-center">
                              <span className="font-medium">
                                {g.title} ({getSportById(g.sport).label})
                              </span>
                              <div className="flex items-center gap-2">
                                <span className="text-slate-400">
                                  {g.currentValue} / {g.targetValue} {g.unit} ({pct}%)
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setWorkspace((prev) =>
                                      prev ? { ...prev, goals: prev.goals.filter((x) => x.id !== g.id) } : prev
                                    )
                                  }
                                  className="text-slate-500 hover:text-rose-400"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                              <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3 text-xs">
                  <h3 className="text-sm font-semibold">Sauvegarde & transfert complet (JSON)</h3>
                  <p className="text-slate-400">
                    Exportez l’intégralité de vos séances, plans et objectifs en un clic ou restaurez une sauvegarde sur un autre téléphone.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleExportBackupJson}
                      className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" /> Exporter ma sauvegarde (.json)
                    </button>
                    <input
                      ref={backupInputRef}
                      type="file"
                      accept=".json"
                      className="hidden"
                      onChange={(e) => handleImportBackupJson(e.target.files)}
                    />
                    <button
                      type="button"
                      onClick={() => backupInputRef.current?.click()}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" /> Restaurer un fichier .json
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Barre de navigation basse ergonomique (5 onglets) */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-slate-950/95 backdrop-blur border-t border-slate-800 px-2 py-1.5 safe-bottom">
        <div className="max-w-5xl mx-auto grid grid-cols-5 gap-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl transition ${
                  active ? 'text-emerald-400 bg-emerald-500/10' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.icon}
                <span className="text-[11px] font-medium mt-0.5 truncate max-w-full">{item.label}</span>
                {item.badge !== undefined && (
                  <span className="absolute top-1 right-1/4 w-4 h-4 rounded-full bg-amber-500 text-slate-950 text-[10px] font-bold flex items-center justify-center">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modale de saisie manuelle d'activité */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveManualActivity}
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Ajouter une séance manuelle</h3>
              <button type="button" onClick={() => setShowManualModal(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-slate-400">Titre</span>
                <input
                  type="text"
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="Ex: Footing endurance ou Renforcement"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-slate-400">Sport</span>
                  <select
                    value={manualSport}
                    onChange={(e) => setManualSport(e.target.value as SportId)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800"
                  >
                    {SPORTS_CATALOG.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-slate-400">Date</span>
                  <input
                    type="date"
                    value={manualDate}
                    onChange={(e) => setManualDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-slate-400">Durée (minutes)</span>
                  <input
                    type="number"
                    min={5}
                    value={manualDurationMin}
                    onChange={(e) => setManualDurationMin(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-slate-400">Distance (km)</span>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    value={manualDistanceKm}
                    onChange={(e) => setManualDistanceKm(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-slate-400">Dénivelé + (m)</span>
                  <input
                    type="number"
                    min={0}
                    value={manualElevGain}
                    onChange={(e) => setManualElevGain(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-slate-400">FC Moyenne (bpm)</span>
                  <input
                    type="number"
                    min={60}
                    max={220}
                    value={manualAvgHr}
                    onChange={(e) => setManualAvgHr(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800"
                  />
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowManualModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modale Confidentialité */}
      {showPrivacyModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 p-5 space-y-3 text-xs text-slate-300">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Politique de confidentialité ALTYO</h3>
              <button type="button" onClick={() => setShowPrivacyModal(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <p>
              Vos données GPS, physiologiques et de planification restent strictement isolées par compte utilisateur.
              En mode hors-ligne, tout est stocké localement sur votre appareil et exportable à tout moment au format JSON.
            </p>
            <p>
              Aucune donnée de santé ou de localisation n’est revendue ni partagée avec des tiers publicitaires.
            </p>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
