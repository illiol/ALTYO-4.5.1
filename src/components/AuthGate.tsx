import React, { useEffect, useState } from 'react';
import { Mountain, Play, LogIn, UserPlus, ShieldCheck, KeyRound } from 'lucide-react';
import { AthleteProfile } from '../types/altyo';
import { supabase, isCloudConfigured } from '../lib/supabase';

interface Props {
  onAuthenticated: (profile: AthleteProfile) => void;
  onEnterDemo: () => void;
}

const LOCAL_PROFILES_KEY = 'altyo_v4_local_profiles';

function loadLocalProfiles(): Record<string, { profile: AthleteProfile; pin?: string }> {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveLocalProfile(email: string, profile: AthleteProfile, pin?: string) {
  const all = loadLocalProfiles();
  all[email.toLowerCase()] = { profile, pin };
  localStorage.setItem(LOCAL_PROFILES_KEY, JSON.stringify(all));
}

export const AuthGate: React.FC<Props> = ({ onAuthenticated, onEnterDemo }) => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [savedProfiles, setSavedProfiles] = useState<AthleteProfile[]>([]);

  useEffect(() => {
    const localMap = loadLocalProfiles();
    setSavedProfiles(Object.values(localMap).map((entry) => entry.profile));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password.trim()) {
      setError('Veuillez saisir une adresse email et un mot de passe.');
      return;
    }

    setLoading(true);
    try {
      if (isCloudConfigured && supabase) {
        if (mode === 'signup') {
          const { data, error: signUpErr } = await supabase.auth.signUp({
            email: cleanEmail,
            password,
            options: { data: { full_name: fullName.trim() || 'Athlète ALTYO' } }
          });
          if (signUpErr) throw signUpErr;
          if (!data.session) {
            setInfo('Compte créé. Vérifiez votre boîte mail pour confirmer votre adresse puis connectez-vous.');
            setLoading(false);
            return;
          }
          const user = data.user!;
          onAuthenticated({
            id: user.id,
            email: user.email || cleanEmail,
            fullName: fullName.trim() || 'Athlète ALTYO',
            isDemo: false,
            primarySport: 'trail',
            level: 'intermediaire',
            weeklyHoursTarget: 6,
            coachStyle: 'bienveillant'
          });
        } else {
          const { data, error: signInErr } = await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password
          });
          if (signInErr) throw signInErr;
          const user = data.user;
          onAuthenticated({
            id: user.id,
            email: user.email || cleanEmail,
            fullName: (user.user_metadata?.full_name as string) || cleanEmail.split('@')[0],
            isDemo: false,
            primarySport: 'trail',
            level: 'intermediaire',
            weeklyHoursTarget: 6,
            coachStyle: 'bienveillant'
          });
        }
      } else {
        const localMap = loadLocalProfiles();
        if (mode === 'signup') {
          if (localMap[cleanEmail]) {
            setError('Un profil local existe déjà avec cet email. Passez en mode Connexion.');
            setLoading(false);
            return;
          }
          const newProfile: AthleteProfile = {
            id: `local_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`,
            email: cleanEmail,
            fullName: fullName.trim() || cleanEmail.split('@')[0],
            isDemo: false,
            primarySport: 'trail',
            level: 'intermediaire',
            weeklyHoursTarget: 6,
            coachStyle: 'bienveillant'
          };
          saveLocalProfile(cleanEmail, newProfile, password);
          onAuthenticated(newProfile);
        } else {
          const found = localMap[cleanEmail];
          if (!found) {
            setError('Aucun profil local trouvé pour cet email. Créez un compte ou testez le Mode Démo.');
            setLoading(false);
            return;
          }
          if (found.pin && found.pin !== password) {
            setError('Mot de passe incorrect.');
            setLoading(false);
            return;
          }
          onAuthenticated(found.profile);
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Erreur lors de l’authentification.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-400">
            <Mountain className="w-7 h-7" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">ALTYO</h1>
          <p className="text-sm text-slate-400">
            Coach sportif intelligent multisport • Planification adaptative & Cartographie 2D/3D
          </p>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-xl space-y-5">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-950">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); setInfo(''); }}
              className={`py-2 text-sm font-medium rounded-lg transition ${
                mode === 'login' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              Connexion
            </button>
            <button
              type="button"
              onClick={() => { setMode('signup'); setError(''); setInfo(''); }}
              className={`py-2 text-sm font-medium rounded-lg transition ${
                mode === 'signup' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              Créer un compte
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Nom complet</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Martin"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="athlete@exemple.fr"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Mot de passe</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
                {error}
              </div>
            )}
            {info && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
                {info}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              {mode === 'login' ? <LogIn className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
              {loading ? 'Chargement...' : mode === 'login' ? 'Se connecter' : 'Créer mon espace vierge'}
            </button>
          </form>

          {savedProfiles.length > 0 && (
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <div className="text-[11px] text-slate-400 flex items-center gap-1">
                <KeyRound className="w-3 h-3 text-emerald-400" /> Accès rapide profils locaux enregistrés :
              </div>
              <div className="flex flex-wrap gap-1.5">
                {savedProfiles.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onAuthenticated(p)}
                    className="px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs text-slate-200"
                  >
                    {p.fullName}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-slate-800" />
            <span className="flex-shrink mx-3 text-xs text-slate-500">OU</span>
            <div className="flex-grow border-t border-slate-800" />
          </div>

          <button
            type="button"
            onClick={onEnterDemo}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-medium text-sm flex items-center justify-center gap-2 transition"
          >
            <Play className="w-4 h-4 text-amber-400" />
            Explorer le Mode Démo (données complètes isolées)
          </button>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              {isCloudConfigured
                ? 'Synchronisation Cloud Supabase active'
                : 'Mode local hors-ligne actif (données isolées sur l’appareil)'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
