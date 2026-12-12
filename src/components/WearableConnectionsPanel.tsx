import React, { useRef, useState } from 'react';
import {
  Watch,
  CheckCircle2,
  Upload,
  Smartphone,
  History,
  Trash2,
  ExternalLink,
  Sparkles,
  FileCheck2
} from 'lucide-react';
import { ActivityRecord, SportId, SyncLogEntry } from '../types/altyo';
import { parseActivityFile } from '../lib/gpxParser';
import { WEARABLE_PROVIDERS } from '../wearables/providers_registry';
import { WearableProvider } from '../wearables/unified_types';

interface Props {
  userId?: string;
  primarySport?: SportId;
  onImportFiles?: (files: FileList | null) => void;
  onActivitiesImported?: (activities: ActivityRecord[]) => { imported: number; duplicates: number };
}

interface WatchBrandConfig {
  id: WearableProvider;
  name: string;
  subtitle: string;
  exportGuide: string;
  oauthUrl?: string;
  clientId?: string;
  mode: 'direct_import' | 'health_connect' | 'oauth_or_import';
}

const WATCH_BRANDS: WatchBrandConfig[] = [
  {
    id: 'strava',
    name: WEARABLE_PROVIDERS.strava.displayName,
    subtitle: 'OAuth2 + Webhooks temps réel ou import GPX / TCX en 1 clic',
    exportGuide: 'Sur Strava → Ouvrez l’activité → Menu ⋮ → Exporter GPX → Importez le fichier ci-dessous (ou connectez OAuth).',
    oauthUrl: WEARABLE_PROVIDERS.strava.authUrl,
    clientId: import.meta.env.VITE_STRAVA_CLIENT_ID,
    mode: 'oauth_or_import'
  },
  {
    id: 'garmin',
    name: WEARABLE_PROVIDERS.garmin.displayName,
    subtitle: 'Fenix, Forerunner, Epix — Synchronisation GPX / TCX ou Health API',
    exportGuide: 'Dans Garmin Connect → Ouvrez votre sortie → Menu ⋮ → Exporter en GPX ou TCX → Sélectionnez le fichier.',
    oauthUrl: WEARABLE_PROVIDERS.garmin.authUrl,
    clientId: import.meta.env.VITE_GARMIN_CLIENT_ID,
    mode: 'oauth_or_import'
  },
  {
    id: 'polar',
    name: WEARABLE_PROVIDERS.polar.displayName,
    subtitle: 'Vantage, Grit X, Pacer — AccessLink OAuth2 & GPX/TCX',
    exportGuide: 'Dans Polar Flow → Cliquez sur votre séance → Exporter la séance (GPX / TCX) → Importez-la ici.',
    oauthUrl: WEARABLE_PROVIDERS.polar.authUrl,
    clientId: import.meta.env.VITE_POLAR_CLIENT_ID,
    mode: 'oauth_or_import'
  },
  {
    id: 'coros',
    name: WEARABLE_PROVIDERS.coros.displayName,
    subtitle: 'Pace, Apex, Vertix — API Open COROS & export GPX / TCX',
    exportGuide: 'Dans l’application COROS → Page de l’activité → Partager / Exporter → Choisir .GPX ou .TCX.',
    oauthUrl: WEARABLE_PROVIDERS.coros.authUrl,
    clientId: import.meta.env.VITE_COROS_CLIENT_ID,
    mode: 'oauth_or_import'
  },
  {
    id: 'suunto',
    name: WEARABLE_PROVIDERS.suunto.displayName,
    subtitle: 'Vertical, Race, 9 Peak — Suunto Cloud API & GPX',
    exportGuide: 'Dans Suunto App → Ouvrez l’entraînement → Menu ⋮ → Exporter au format GPX.',
    oauthUrl: WEARABLE_PROVIDERS.suunto.authUrl,
    clientId: import.meta.env.VITE_SUUNTO_CLIENT_ID,
    mode: 'oauth_or_import'
  },
  {
    id: 'wahoo',
    name: WEARABLE_PROVIDERS.wahoo.displayName,
    subtitle: 'ELEMNT RIVAL, ROAM, BOLT — Wahoo Cloud API & GPX / TCX',
    exportGuide: 'Dans Wahoo ELEMNT → Historique → Partager le fichier GPX / TCX vers votre téléphone.',
    oauthUrl: WEARABLE_PROVIDERS.wahoo.authUrl,
    clientId: import.meta.env.VITE_WAHOO_CLIENT_ID,
    mode: 'oauth_or_import'
  },
  {
    id: 'fitbit_google_health',
    name: WEARABLE_PROVIDERS.fitbit_google_health.displayName,
    subtitle: 'Fitbit Charge/Sense & Google Pixel Watch — OAuth2 & TCX',
    exportGuide: 'Sur Fitbit.com → Journal des activités → Exporter en TCX → Importez dans ALTYO.',
    oauthUrl: WEARABLE_PROVIDERS.fitbit_google_health.authUrl,
    clientId: import.meta.env.VITE_FITBIT_CLIENT_ID,
    mode: 'oauth_or_import'
  },
  {
    id: 'withings',
    name: WEARABLE_PROVIDERS.withings.displayName,
    subtitle: 'ScanWatch, Steel HR — Withings Health Mate API',
    exportGuide: 'Connectez Withings via OAuth2 ou exportez vos activités via Health Connect.',
    oauthUrl: WEARABLE_PROVIDERS.withings.authUrl,
    clientId: import.meta.env.VITE_WITHINGS_CLIENT_ID,
    mode: 'oauth_or_import'
  },
  {
    id: 'oura',
    name: WEARABLE_PROVIDERS.oura.displayName,
    subtitle: 'Bague Oura Gen 3 / Ring 4 — Sommeil, HRV & Readiness v2',
    exportGuide: 'Connectez votre compte Oura Cloud API v2 pour importer sommeil, HRV et préparation.',
    oauthUrl: WEARABLE_PROVIDERS.oura.authUrl,
    clientId: import.meta.env.VITE_OURA_CLIENT_ID,
    mode: 'oauth_or_import'
  },
  {
    id: 'whoop',
    name: WEARABLE_PROVIDERS.whoop.displayName,
    subtitle: 'WHOOP 4.0 — Strain, Recovery, HRV & Séances',
    exportGuide: 'Connectez votre compte WHOOP Developer API v1 pour synchroniser récupération et charge.',
    oauthUrl: WEARABLE_PROVIDERS.whoop.authUrl,
    clientId: import.meta.env.VITE_WHOOP_CLIENT_ID,
    mode: 'oauth_or_import'
  },
  {
    id: 'ultrahuman',
    name: WEARABLE_PROVIDERS.ultrahuman.displayName,
    subtitle: 'Ring AIR — Métabolisme, HRV & Récupération',
    exportGuide: 'Connectez votre bague Ultrahuman via OAuth2 Partner API.',
    oauthUrl: WEARABLE_PROVIDERS.ultrahuman.authUrl,
    clientId: import.meta.env.VITE_ULTRAHUMAN_CLIENT_ID,
    mode: 'oauth_or_import'
  },
  {
    id: 'health_connect',
    name: WEARABLE_PROVIDERS.health_connect.displayName,
    subtitle: 'Samsung Galaxy Watch, Amazfit/Zepp, Xiaomi/Mi Fitness, Huawei, Pixel Watch',
    exportGuide: 'Activez Health Connect dans Android pour synchroniser automatiquement Samsung Health, Zepp, Mi Fitness, Huawei et Google Fit.',
    mode: 'health_connect'
  },
  {
    id: 'apple_healthkit',
    name: WEARABLE_PROVIDERS.apple_healthkit.displayName,
    subtitle: 'Apple Watch — Passerelle iOS HealthKit',
    exportGuide: 'Autorisez la lecture des entraînements et fréquences cardiaques dans Apple Santé (iOS).',
    mode: 'health_connect'
  }
];

export const WearableConnectionsPanel: React.FC<Props> = ({
  userId = 'local_user',
  primarySport = 'trail',
  onImportFiles,
  onActivitiesImported
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedBrand, setSelectedBrand] = useState<WearableProvider>('strava');
  const [connectedIds, setConnectedIds] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem('altyo_v45_connected_watches');
      return raw ? JSON.parse(raw) : { garmin: true, strava: true, health_connect: true };
    } catch {
      return { garmin: true, strava: true, health_connect: true };
    }
  });
  const [logs, setLogs] = useState<SyncLogEntry[]>([]);

  const activeBrand = WATCH_BRANDS.find((b) => b.id === selectedBrand) || WATCH_BRANDS[0];

  const addLog = (provider: string, details: string, importedCount = 0, duplicatesSkipped = 0) => {
    setLogs((prev) => [
      {
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toLocaleTimeString('fr-FR'),
        provider,
        status: 'success',
        importedCount,
        duplicatesSkipped,
        details
      },
      ...prev
    ]);
  };

  const handleActivateBrand = (brand: WatchBrandConfig) => {
    setSelectedBrand(brand.id);
    const next = { ...connectedIds, [brand.id]: true };
    setConnectedIds(next);
    localStorage.setItem('altyo_v45_connected_watches', JSON.stringify(next));

    const providerMeta = WEARABLE_PROVIDERS[brand.id];
    const hasValidClientId = Boolean(brand.clientId && brand.clientId !== '0' && brand.clientId.trim() !== '');
    if (hasValidClientId && brand.oauthUrl) {
      const redirectUri = encodeURIComponent(`${window.location.origin}/oauth/callback`);
      const scope = encodeURIComponent(providerMeta.scopes.join(' '));
      const authHref = `${brand.oauthUrl}?client_id=${encodeURIComponent(brand.clientId!)}&response_type=code&redirect_uri=${redirectUri}&scope=${scope}&state=${encodeURIComponent(userId)}`;
      addLog(brand.name, 'Ouverture de l’autorisation OAuth2 officielle…');
      window.open(authHref, '_blank', 'noopener,noreferrer');
      return;
    }

    addLog(
      brand.name,
      brand.mode === 'health_connect'
        ? 'Passerelle mobile activée (Android Health Connect / HealthKit).'
        : 'Source activée en mode import direct GPX / TCX (aucune clé OAuth requise).'
    );
  };

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (onImportFiles) {
      onImportFiles(files);
    }

    if (onActivitiesImported) {
      const parsedList: ActivityRecord[] = [];
      for (const file of Array.from(files)) {
        const text = await file.text();
        const act = await parseActivityFile(text, file.name, userId, primarySport);
        if (act) {
          act.source = (activeBrand.id === 'fitbit_google_health'
            ? 'fitbit'
            : activeBrand.id === 'apple_healthkit'
            ? 'apple_health'
            : ['garmin', 'strava', 'polar', 'coros', 'suunto', 'wahoo', 'health_connect'].includes(activeBrand.id)
            ? activeBrand.id
            : act.source) as ActivityRecord['source'];
          parsedList.push(act);
        }
      }
      const res = onActivitiesImported(parsedList);
      addLog(
        activeBrand.name,
        `${res.imported} activité(s) importée(s)${res.duplicates > 0 ? `, ${res.duplicates} doublon(s) ignoré(s)` : ''}.`,
        res.imported,
        res.duplicates
      );
    } else {
      addLog(
        activeBrand.name,
        `${files.length} fichier(s) GPX/TCX transmis au moteur d’analyse ALTYO.`,
        files.length
      );
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept=".gpx,.tcx,.xml"
        multiple
        onChange={handleFilePicked}
        className="hidden"
      />

      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Watch className="w-5 h-5 text-emerald-400" />
            <h3 className="font-semibold text-base">Montres, Capteurs & Strava (13 connecteurs)</h3>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            <Sparkles className="w-3.5 h-3.5" /> OAuth2 + Health Connect + GPX/TCX
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500/15 via-slate-950 to-sky-500/10 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-emerald-400" />
              <span>Importer depuis {activeBrand.name}</span>
            </div>
            <p className="text-xs text-slate-300">{activeBrand.exportGuide}</p>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="shrink-0 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center justify-center gap-2 transition shadow-lg shadow-emerald-500/10"
          >
            <Upload className="w-4 h-4" />
            Choisir fichier .GPX / .TCX
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {WATCH_BRANDS.map((brand) => {
            const isActive = Boolean(connectedIds[brand.id]);
            const isSelected = selectedBrand === brand.id;
            const hasOAuth = Boolean(brand.clientId && brand.clientId !== '0' && brand.oauthUrl);

            return (
              <div
                key={brand.id}
                onClick={() => setSelectedBrand(brand.id)}
                className={`p-3.5 rounded-xl border transition cursor-pointer space-y-2 ${
                  isSelected
                    ? 'bg-slate-950 border-emerald-500/60'
                    : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-medium text-sm flex items-center gap-2">
                    {brand.mode === 'health_connect' ? (
                      <Smartphone className="w-4 h-4 text-sky-400 shrink-0" />
                    ) : (
                      <CheckCircle2 className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-400' : 'text-slate-500'}`} />
                    )}
                    <span>{brand.name}</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {hasOAuth && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleActivateBrand(brand);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-sky-500/20 text-sky-300 hover:bg-sky-500/30 text-xs font-medium flex items-center gap-1"
                      >
                        OAuth <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleActivateBrand(brand);
                        if (brand.mode !== 'health_connect') {
                          fileInputRef.current?.click();
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold transition"
                    >
                      {brand.mode === 'health_connect' ? 'Activer' : 'Importer'}
                    </button>
                  </div>
                </div>
                <p className="text-xs text-slate-400">{brand.subtitle}</p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <History className="w-4 h-4 text-emerald-400" />
            <span>Journal des imports & synchronisations</span>
          </div>
          {logs.length > 0 && (
            <button
              type="button"
              onClick={() => setLogs([])}
              className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" /> Vider
            </button>
          )}
        </div>
        {logs.length === 0 ? (
          <p className="text-xs text-slate-400">
            Prêt : sélectionnez votre montre ou Strava ci-dessus pour synchroniser vos activités via OAuth2, Health Connect ou fichier <strong>.GPX / .TCX</strong>.
          </p>
        ) : (
          <div className="space-y-1.5 text-xs">
            {logs.map((l) => (
              <div key={l.id} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex justify-between gap-2">
                <span>
                  <strong className="text-emerald-300">[{l.timestamp}] {l.provider} :</strong> {l.details}
                </span>
                {l.importedCount > 0 && (
                  <span className="text-emerald-400 font-medium shrink-0">+{l.importedCount} activité(s)</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
