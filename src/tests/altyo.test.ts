import { describe, it, expect } from 'vitest';
import { SPORTS_CATALOG, getSportById } from '../data/sportsCatalog';
import { buildDemoWorkspace } from '../data/demoAccount';
import { parseActivityFile } from '../lib/gpxParser';
import {
  computeTrainingMetrics,
  generateAdaptiveRecommendation,
  generateMultiWeekProgram,
  generateSessionLibrary
} from '../lib/coachingEngine';
import {
  buildReplaySamples,
  decimateTrackPoints,
  getMetricColor,
  getSampleAtElapsedMs
} from '../lib/replay3d';
import { applyActivitiesToGoals } from '../lib/cloudSync';
import { GoalItem, TrackPoint } from '../types/altyo';

const SAMPLE_GPX = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="ALTYO Test">
  <trk>
    <name>Sortie Trail Embrun</name>
    <trkseg>
      <trkpt lat="44.5640" lon="6.4950"><ele>870</ele><time>2026-05-10T08:00:00Z</time></trkpt>
      <trkpt lat="44.5680" lon="6.4980"><ele>950</ele><time>2026-05-10T08:06:00Z</time></trkpt>
      <trkpt lat="44.5730" lon="6.5020"><ele>1060</ele><time>2026-05-10T08:13:00Z</time></trkpt>
      <trkpt lat="44.5780" lon="6.5060"><ele>1180</ele><time>2026-05-10T08:21:00Z</time></trkpt>
    </trkseg>
  </trk>
</gpx>`;

describe('ALTYO V4.5 Core & Ergonomics Verification', () => {
  it('exposes all 12 multisport disciplines', () => {
    expect(SPORTS_CATALOG).toHaveLength(12);
    expect(getSportById('trail').label).toContain('Trail');
    expect(getSportById('ppg').label).toContain('PPG');
  });

  it('isolates the Demo account from real user accounts', () => {
    const demo = buildDemoWorkspace();
    expect(demo.profile.isDemo).toBe(true);
    expect(demo.activities.length).toBeGreaterThanOrEqual(2);
    expect(demo.sessions.length).toBeGreaterThanOrEqual(4);
  });

  it('parses GPX files, calculates splits, D+ and deterministic SHA-256 hash', async () => {
    const act1 = await parseActivityFile(SAMPLE_GPX, 'embrun.gpx', 'user_1', 'trail');
    const act2 = await parseActivityFile(SAMPLE_GPX, 'embrun_copy.gpx', 'user_1', 'trail');
    expect(act1).not.toBeNull();
    expect(act1!.distanceKm).toBeGreaterThan(1.5);
    expect(act1!.elevationGainM).toBeGreaterThan(280);
    expect(act1!.hash).toBe(act2!.hash);
  });

  it('generates periodized multi-week training programs and session library', () => {
    const { program, sessions } = generateMultiWeekProgram({
      userId: 'user_1',
      title: 'Prépa Trail 30km',
      sport: 'trail',
      level: 'intermediaire',
      experienceYears: 2,
      goalDescription: 'Trail 30km 1800m D+',
      goalDate: new Date(Date.now() + 28 * 86400000).toISOString().slice(0, 10),
      daysPerWeek: 4,
      weeklyHours: 6,
      preferences: 'Côtes',
      equipment: 'Montre GPS',
      constraints: 'Week-end',
      limitations: ''
    });
    expect(program.milestones.length).toBeGreaterThanOrEqual(2);
    expect(sessions.length).toBeGreaterThanOrEqual(12);
    expect(generateSessionLibrary('user_1').length).toBeGreaterThanOrEqual(8);
  });

  it('computes CTL/ATL/TSB/ACWR and adaptive coach recommendations', async () => {
    const act = (await parseActivityFile(SAMPLE_GPX, 'embrun.gpx', 'user_1', 'trail'))!;
    const metrics = computeTrainingMetrics([act]);
    expect(metrics.weeklyDistanceKm).toBe(act.distanceKm);
    const rec = generateAdaptiveRecommendation('user_1', 'analytique', act, [act], []);
    expect(rec.summary.length).toBeGreaterThan(10);
  });

  it('decimates dense GPS tracks smoothly and interpolates 3D replay samples', () => {
    const densePoints: TrackPoint[] = Array.from({ length: 2500 }, (_, i) => ({
      lat: 44.5 + i * 0.0001,
      lon: 6.4 + i * 0.0001,
      ele: 900 + Math.sin(i / 50) * 120,
      hr: 145 + (i % 25),
      time: new Date(Date.parse('2026-05-10T08:00:00Z') + i * 2000).toISOString()
    }));

    const decimated = decimateTrackPoints(densePoints, 500);
    expect(decimated).toHaveLength(500);
    expect(decimated[0]).toEqual(densePoints[0]);
    expect(decimated[499]).toEqual(densePoints[2499]);

    const samples = buildReplaySamples(densePoints, 5000, 500);
    expect(samples).toHaveLength(500);
    const midSample = getSampleAtElapsedMs(samples, samples[samples.length - 1].tMs / 2);
    expect(midSample).not.toBeNull();
    expect(getMetricColor(midSample!, 'slope')).toMatch(/^#/);
  });

  it('automatically updates active goals when new activities are imported', async () => {
    const act = (await parseActivityFile(SAMPLE_GPX, 'embrun.gpx', 'user_1', 'trail'))!;
    const goals: GoalItem[] = [
      {
        id: 'g1',
        userId: 'user_1',
        category: 'distance',
        sport: 'trail',
        title: 'Objectif 50 km Trail',
        targetValue: 50,
        currentValue: 10,
        unit: 'km',
        deadline: '2026-12-31',
        completed: false
      }
    ];
    const updated = applyActivitiesToGoals(goals, [act]);
    expect(updated[0].currentValue).toBeGreaterThan(10);
  });
});
