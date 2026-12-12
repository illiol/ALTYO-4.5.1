import React, { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import {
  Layers,
  Play,
  Pause,
  Compass,
  Box,
  Map as MapIcon,
  Eye,
  Navigation,
  Move,
  Mountain,
  Gauge,
  HeartPulse,
  RotateCcw
} from 'lucide-react';
import { ActivityRecord } from '../types/altyo';
import {
  buildReplaySamples,
  Camera3DMode,
  ColorMetric3D,
  decimateTrackPoints,
  getMetricColor,
  getSampleAtElapsedMs,
  ReplaySample
} from '../lib/replay3d';

interface Props {
  activities: ActivityRecord[];
  selectedActivityId?: string;
}

type BaseLayerId = 'topo' | 'osm' | 'satellite';

const TILE_LAYERS: Record<BaseLayerId, { label: string; url: string; attribution: string }> = {
  topo: {
    label: 'Topo',
    url: 'https://a.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '© OpenTopoMap (CC-BY-SA)'
  },
  osm: {
    label: 'OSM',
    url: 'https://a.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© OpenStreetMap'
  },
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '© Esri'
  }
};

function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h${String(m).padStart(2, '0')}m`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function buildColoredGeoJson(samples: ReplaySample[], metric: ColorMetric3D) {
  const features = samples.slice(1).map((curr, idx) => {
    const prev = samples[idx];
    return {
      type: 'Feature' as const,
      properties: {
        color: getMetricColor(curr, metric)
      },
      geometry: {
        type: 'LineString' as const,
        coordinates: [
          [prev.lon, prev.lat, prev.ele],
          [curr.lon, curr.lat, curr.ele]
        ]
      }
    };
  });
  return {
    type: 'FeatureCollection' as const,
    features
  };
}

export const Map2D3DView: React.FC<Props> = ({ activities, selectedActivityId }) => {
  const gpsActivities = useMemo(() => activities.filter((a) => a.points.length >= 2), [activities]);
  const [primaryId, setPrimaryId] = useState<string>(selectedActivityId || gpsActivities[0]?.id || '');
  const [compareId, setCompareId] = useState<string>('');
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [baseLayer, setBaseLayer] = useState<BaseLayerId>('topo');

  const [cameraMode, setCameraMode] = useState<Camera3DMode>('follow');
  const [colorMetric, setColorMetric] = useState<ColorMetric3D>('slope');
  const [exaggeration, setExaggeration] = useState<number>(1.35);
  const [pitch, setPitch] = useState<number>(62);
  const [bearing, setBearing] = useState<number>(20);
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(5);
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<maplibregl.Map | null>(null);
  const mapLoadedRef = useRef<boolean>(false);
  const markerInstanceRef = useRef<maplibregl.Marker | null>(null);
  const cameraModeRef = useRef<Camera3DMode>(cameraMode);
  cameraModeRef.current = cameraMode;

  useEffect(() => {
    if (selectedActivityId && gpsActivities.some((a) => a.id === selectedActivityId)) {
      setPrimaryId(selectedActivityId);
    }
  }, [selectedActivityId, gpsActivities]);

  const primaryTrack = useMemo(
    () => gpsActivities.find((a) => a.id === primaryId) || gpsActivities[0] || null,
    [gpsActivities, primaryId]
  );
  const compareTrack = useMemo(
    () => gpsActivities.find((a) => a.id === compareId) || null,
    [gpsActivities, compareId]
  );

  const samples = useMemo(() => {
    if (!primaryTrack) return [];
    return buildReplaySamples(primaryTrack.points, primaryTrack.durationSec, 900);
  }, [primaryTrack]);

  const totalDurationMs = samples.length ? samples[samples.length - 1].tMs : 0;

  const activeSample = useMemo(
    () => getSampleAtElapsedMs(samples, elapsedMs),
    [samples, elapsedMs]
  );

  useEffect(() => {
    if (!primaryTrack && gpsActivities[0]) {
      setPrimaryId(gpsActivities[0].id);
    }
  }, [gpsActivities, primaryTrack]);

  useEffect(() => {
    setElapsedMs(0);
    setPlaying(false);
  }, [primaryTrack?.id]);

  // Smooth requestAnimationFrame playback loop
  useEffect(() => {
    if (!playing || totalDurationMs <= 0) return;
    let rafId = 0;
    let lastFrameTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(250, now - lastFrameTime);
      lastFrameTime = now;
      setElapsedMs((prev) => {
        const next = prev + dt * speedMultiplier;
        if (next >= totalDurationMs) {
          setPlaying(false);
          return totalDurationMs;
        }
        return next;
      });
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [playing, speedMultiplier, totalDurationMs]);

  // Initialize unified MapLibre map (only recreated when baseLayer or selected tracks change)
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
      mapLoadedRef.current = false;
    }

    const startSample = samples[0] || { lat: 44.565, lon: 6.495, ele: 1200, bearingDeg: 20 };
    const layerInfo = TILE_LAYERS[baseLayer];

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: {
        version: 8,
        sources: {
          baseRaster: {
            type: 'raster',
            tiles: [layerInfo.url],
            tileSize: 256,
            attribution: layerInfo.attribution
          },
          terrainDem: {
            type: 'raster-dem',
            tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
            encoding: 'terrarium',
            tileSize: 256,
            maxzoom: 14
          }
        },
        layers: [
          {
            id: 'base-layer',
            type: 'raster',
            source: 'baseRaster'
          }
        ],
        terrain:
          viewMode === '3d'
            ? {
                source: 'terrainDem',
                exaggeration
              }
            : undefined
      },
      center: [startSample.lon, startSample.lat],
      zoom: 13.2,
      pitch: viewMode === '3d' ? pitch : 0,
      bearing: viewMode === '3d' ? bearing : 0
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

    const onUserInteract = () => {
      if (cameraModeRef.current === 'follow') {
        setCameraMode('free');
      }
    };
    map.on('dragstart', onUserInteract);
    map.on('wheel', onUserInteract);

    const el = document.createElement('div');
    el.className =
      'w-4 h-4 rounded-full bg-amber-400 border-2 border-white shadow-[0_0_16px_rgba(251,191,36,0.95)]';

    const marker = new maplibregl.Marker({ element: el })
      .setLngLat([startSample.lon, startSample.lat])
      .addTo(map);
    markerInstanceRef.current = marker;

    map.on('load', () => {
      mapLoadedRef.current = true;
      if (samples.length >= 2) {
        map.addSource('full-route', {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'LineString',
              coordinates: samples.map((s) => [s.lon, s.lat, s.ele])
            }
          }
        });
        map.addLayer({
          id: 'full-route-ghost',
          type: 'line',
          source: 'full-route',
          paint: {
            'line-color': '#64748b',
            'line-width': 3,
            'line-opacity': 0.55
          }
        });

        map.addSource('colored-route', {
          type: 'geojson',
          data: buildColoredGeoJson(samples, colorMetric)
        });
        map.addLayer({
          id: 'colored-route-layer',
          type: 'line',
          source: 'colored-route',
          paint: {
            'line-color': ['get', 'color'],
            'line-width': 5.5
          }
        });

        if (cameraModeRef.current === 'overview' || viewMode === '2d') {
          const lons = samples.map((s) => s.lon);
          const lats = samples.map((s) => s.lat);
          map.fitBounds(
            [
              [Math.min(...lons), Math.min(...lats)],
              [Math.max(...lons), Math.max(...lats)]
            ],
            { padding: 36, pitch: viewMode === '3d' ? 52 : 0, duration: 400 }
          );
        }
      }

      if (compareTrack && compareTrack.points.length >= 2) {
        const cmpPts = decimateTrackPoints(compareTrack.points, 600);
        map.addSource('compare-route-3d', {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'LineString',
              coordinates: cmpPts.map((p) => [p.lon, p.lat, p.ele])
            }
          }
        });
        map.addLayer({
          id: 'compare-route-3d-line',
          type: 'line',
          source: 'compare-route-3d',
          paint: {
            'line-color': '#38bdf8',
            'line-width': 3.5,
            'line-dasharray': [2, 2]
          }
        });
      }
    });

    mapInstanceRef.current = map;
    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markerInstanceRef.current = null;
      mapLoadedRef.current = false;
    };
  }, [baseLayer, primaryTrack, compareTrack]);

  // Live update of 2D/3D mode and terrain exaggeration without reloading tiles
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapLoadedRef.current) return;
    if (viewMode === '3d') {
      map.setTerrain({ source: 'terrainDem', exaggeration });
      map.easeTo({ pitch, bearing, duration: 250 });
    } else {
      map.setTerrain(null);
      map.easeTo({ pitch: 0, bearing: 0, duration: 250 });
    }
  }, [viewMode, exaggeration]);

  // Live update of route metric coloring without reloading map
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapLoadedRef.current || samples.length < 2) return;
    const src = map.getSource('colored-route') as maplibregl.GeoJSONSource | undefined;
    if (src) {
      src.setData(buildColoredGeoJson(samples, colorMetric));
    }
  }, [colorMetric, samples]);

  // Live camera & marker sync during replay
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !activeSample) return;
    markerInstanceRef.current?.setLngLat([activeSample.lon, activeSample.lat]);

    if (cameraMode === 'follow') {
      map.easeTo({
        center: [activeSample.lon, activeSample.lat],
        bearing: viewMode === '3d' ? activeSample.bearingDeg || bearing : 0,
        pitch: viewMode === '3d' ? pitch : 0,
        zoom: Math.max(map.getZoom(), 14.2),
        duration: 100,
        easing: (t) => t
      });
    } else if (cameraMode === 'overview' && samples.length >= 2) {
      const lons = samples.map((s) => s.lon);
      const lats = samples.map((s) => s.lat);
      map.fitBounds(
        [
          [Math.min(...lons), Math.min(...lats)],
          [Math.max(...lons), Math.max(...lats)]
        ],
        {
          padding: 36,
          pitch: viewMode === '3d' ? pitch : 0,
          bearing: viewMode === '3d' ? bearing : 0,
          duration: 250
        }
      );
    }
  }, [activeSample, cameraMode, pitch, bearing, viewMode, samples]);

  const elevationChart = useMemo(() => {
    if (samples.length < 2) return null;
    const eles = samples.map((s) => s.ele);
    const minE = Math.min(...eles);
    const maxE = Math.max(...eles);
    const spanE = Math.max(10, maxE - minE);

    const coords = samples.map((s, idx) => {
      const x = (idx / (samples.length - 1)) * 400;
      const y = 70 - ((s.ele - minE) / spanE) * 58;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

    const activeIdx = activeSample ? Math.min(samples.length - 1, activeSample.index) : 0;
    const activeX = (activeIdx / (samples.length - 1)) * 400;
    const activeY = 70 - (((activeSample?.ele ?? minE) - minE) / spanE) * 58;

    return {
      minE: Math.round(minE),
      maxE: Math.round(maxE),
      polyline: coords.join(' '),
      areaPolygon: `0,72 ${coords.join(' ')} 400,72`,
      activeX,
      activeY
    };
  }, [samples, activeSample]);

  const handleProfileClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!totalDurationMs) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    setElapsedMs(ratio * totalDurationMs);
  };

  if (gpsActivities.length === 0) {
    return (
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 text-center text-xs text-slate-400">
        Aucune trace GPS disponible. Importez un fichier .GPX ou .TCX pour lancer le replay cartographique 2D / 3D.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                viewMode === '3d' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              <Box className="w-3.5 h-3.5" /> Relief 3D
            </button>
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                viewMode === '2d' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" /> Carte 2D
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <Layers className="w-3.5 h-3.5 text-slate-400" />
            {(['topo', 'osm', 'satellite'] as BaseLayerId[]).map((id) => (
              <button
                type="button"
                key={id}
                onClick={() => setBaseLayer(id)}
                className={`px-2.5 py-1 rounded-lg border ${
                  baseLayer === id
                    ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                    : 'border-slate-700 bg-slate-950 text-slate-400'
                }`}
              >
                {TILE_LAYERS[id].label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-400">Parcours principal</span>
            <select
              value={primaryTrack?.id || ''}
              onChange={(e) => setPrimaryId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800"
            >
              {gpsActivities.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title} ({a.distanceKm} km • +{a.elevationGainM}m)
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-slate-400">Comparer avec une 2e trace</span>
            <select
              value={compareId}
              onChange={(e) => setCompareId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800"
            >
              <option value="">— Aucune superposition —</option>
              {gpsActivities
                .filter((a) => a.id !== primaryTrack?.id)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title} ({a.distanceKm} km • +{a.elevationGainM}m)
                  </option>
                ))}
            </select>
          </label>
        </div>

        <div className="space-y-3 pt-2 border-t border-slate-800 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400 mr-1">Caméra :</span>
              <button
                type="button"
                onClick={() => setCameraMode('follow')}
                className={`px-2.5 py-1 rounded-lg flex items-center gap-1 ${
                  cameraMode === 'follow' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50' : 'bg-slate-950 text-slate-400'
                }`}
              >
                <Navigation className="w-3 h-3" /> Suivi
              </button>
              <button
                type="button"
                onClick={() => setCameraMode('overview')}
                className={`px-2.5 py-1 rounded-lg flex items-center gap-1 ${
                  cameraMode === 'overview' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50' : 'bg-slate-950 text-slate-400'
                }`}
              >
                <Eye className="w-3 h-3" /> Ensemble
              </button>
              <button
                type="button"
                onClick={() => setCameraMode('free')}
                className={`px-2.5 py-1 rounded-lg flex items-center gap-1 ${
                  cameraMode === 'free' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50' : 'bg-slate-950 text-slate-400'
                }`}
              >
                <Move className="w-3 h-3" /> Libre
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-slate-400">Tracé :</span>
              {(
                [
                  { id: 'slope', label: 'Pente %' },
                  { id: 'hr', label: 'Cardio' },
                  { id: 'speed', label: 'Vitesse' }
                ] as { id: ColorMetric3D; label: string }[]
              ).map((m) => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => setColorMetric(m.id)}
                  className={`px-2.5 py-1 rounded-lg ${
                    colorMetric === m.id ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50' : 'bg-slate-950 text-slate-400'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {viewMode === '3d' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="text-slate-400">Relief : {exaggeration.toFixed(1)}x</span>
                <input
                  type="range"
                  min={0.5}
                  max={2.5}
                  step={0.1}
                  value={exaggeration}
                  onChange={(e) => setExaggeration(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Inclinaison : {pitch}°</span>
                <input
                  type="range"
                  min={0}
                  max={80}
                  value={pitch}
                  onChange={(e) => setPitch(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400 flex items-center gap-1">
                  <Compass className="w-3.5 h-3.5" /> Orientation : {bearing}°
                </span>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={bearing}
                  onChange={(e) => setBearing(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </label>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 relative">
        <div ref={mapContainerRef} className="w-full h-80 sm:h-96" />

        {activeSample && (
          <div className="bg-slate-950/90 border-t border-slate-800 px-4 py-2.5 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              <Mountain className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Alt: <strong>{Math.round(activeSample.ele)} m</strong> (+{activeSample.elevGainM}m)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>Pente: <strong>{activeSample.slopePct > 0 ? `+${activeSample.slopePct}` : activeSample.slopePct}%</strong></span>
            </div>
            <div>
              <span className="text-slate-400">Dist:</span> <strong>{activeSample.distKm} km</strong>
            </div>
            <div>
              <span className="text-slate-400">Vit:</span> <strong>{activeSample.speedKmh} km/h</strong>
            </div>
            <div className="flex items-center gap-1">
              <HeartPulse className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>FC: <strong>{activeSample.hr ? `${activeSample.hr} bpm` : '—'}</strong></span>
            </div>
          </div>
        )}
      </div>

      {primaryTrack && totalDurationMs > 0 && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (elapsedMs >= totalDurationMs) setElapsedMs(0);
                  setPlaying((p) => !p);
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5"
              >
                {playing ? <><Pause className="w-3.5 h-3.5" /> Pause</> : <><Play className="w-3.5 h-3.5" /> Rejouer</>}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setElapsedMs(0);
                }}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
                title="Réinitialiser"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1 text-xs">
              {[1, 2, 5, 10].map((mult) => (
                <button
                  type="button"
                  key={mult}
                  onClick={() => setSpeedMultiplier(mult)}
                  className={`px-2 py-1 rounded-lg font-mono ${
                    speedMultiplier === mult ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50' : 'bg-slate-950 text-slate-400'
                  }`}
                >
                  {mult}x
                </button>
              ))}
            </div>

            <div className="text-xs font-mono text-slate-300">
              {formatElapsed(elapsedMs)} / {formatElapsed(totalDurationMs)}
            </div>
          </div>

          <input
            type="range"
            min={0}
            max={totalDurationMs}
            step={250}
            value={elapsedMs}
            onChange={(e) => setElapsedMs(Number(e.target.value))}
            className="w-full accent-emerald-500"
          />

          {elevationChart && (
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Profil d’altitude (touchez le graphe pour déplacer le curseur)</span>
                <span>Min {elevationChart.minE} m • Max {elevationChart.maxE} m</span>
              </div>
              <svg
                viewBox="0 0 400 72"
                onClick={handleProfileClick}
                className="w-full h-20 rounded-xl bg-slate-950 border border-slate-800 cursor-crosshair"
              >
                <polygon points={elevationChart.areaPolygon} fill="rgba(16, 185, 129, 0.16)" />
                <polyline
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2"
                  points={elevationChart.polyline}
                />
                <line
                  x1={elevationChart.activeX}
                  y1={0}
                  x2={elevationChart.activeX}
                  y2={72}
                  stroke="#fbbf24"
                  strokeWidth="1.5"
                  strokeDasharray="3 2"
                />
                <circle
                  cx={elevationChart.activeX}
                  cy={elevationChart.activeY}
                  r="4.5"
                  fill="#fbbf24"
                  stroke="#020617"
                  strokeWidth="1.5"
                />
              </svg>
            </div>
          )}
        </div>
      )}

      {primaryTrack && compareTrack && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2 text-xs">
          <h4 className="font-semibold text-slate-200">Comparaison de 2 parcours</h4>
          <div className="grid grid-cols-4 gap-2 text-slate-400 border-b border-slate-800 pb-1">
            <span>Indicateur</span>
            <span className="text-emerald-400">Parcours 1</span>
            <span className="text-sky-400">Parcours 2</span>
            <span>Écart</span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            <span>Distance</span>
            <span>{primaryTrack.distanceKm} km</span>
            <span>{compareTrack.distanceKm} km</span>
            <span>{(primaryTrack.distanceKm - compareTrack.distanceKm).toFixed(2)} km</span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            <span>Dénivelé +</span>
            <span>+{primaryTrack.elevationGainM} m</span>
            <span>+{compareTrack.elevationGainM} m</span>
            <span>{primaryTrack.elevationGainM - compareTrack.elevationGainM} m</span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            <span>Vitesse moy.</span>
            <span>{primaryTrack.avgSpeedKmh} km/h</span>
            <span>{compareTrack.avgSpeedKmh} km/h</span>
            <span>{(primaryTrack.avgSpeedKmh - compareTrack.avgSpeedKmh).toFixed(1)} km/h</span>
          </div>
        </div>
      )}
    </div>
  );
};
