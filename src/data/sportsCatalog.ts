import { SportId } from '../types/altyo';

export interface SportDefinition {
  id: SportId;
  label: string;
  category: 'endurance' | 'montagne' | 'renforcement';
  primaryMetric: string;
  sessionTypes: {
    type: string;
    title: string;
    zone: 'Z1' | 'Z2' | 'Z3' | 'Z4' | 'Z5';
    defaultMin: number;
    description: string;
    exercises?: string[];
  }[];
}

export const SPORTS_CATALOG: Record<SportId, SportDefinition> = {
  running: {
    id: 'running',
    label: 'Course à pied',
    category: 'endurance',
    primaryMetric: 'Allure (min/km) & VMA',
    sessionTypes: [
      { type: 'EF', title: 'Endurance fondamentale', zone: 'Z2', defaultMin: 50, description: 'Footing souple en aisance respiratoire (65-75% FCmax).' },
      { type: 'VMA', title: 'Fractionné court VMA', zone: 'Z5', defaultMin: 55, description: '20 min échauffement + 12x30s/30s à 100% VMA + 10 min retour au calme.' },
      { type: 'Seuil', title: 'Travail au seuil lactique', zone: 'Z4', defaultMin: 60, description: '20 min EF + 3x8 min allure semi-marathon (r=2 min) + 10 min calme.' },
      { type: 'Sortie longue', title: 'Sortie longue progressive', zone: 'Z2', defaultMin: 90, description: '75 min Z2 + 15 min allure cible.' },
      { type: 'Allure', title: 'Travail d’allure spécifique', zone: 'Z3', defaultMin: 65, description: '4x2000m allure objectif avec récupération 90s.' }
    ]
  },
  trail: {
    id: 'trail',
    label: 'Trail & Ultra-trail',
    category: 'montagne',
    primaryMetric: 'Dénivelé + (m/h) & Temps d’effort',
    sessionTypes: [
      { type: 'EF', title: 'Endurance vallonnée', zone: 'Z2', defaultMin: 65, description: 'Sortie souple sur sentiers techniques, gestion des appuis.' },
      { type: 'Cotes', title: 'Travail en côtes courtes & longues', zone: 'Z4', defaultMin: 70, description: '10x1 min30 en côte (8-12%) récupération descente trot.' },
      { type: 'Rando-course', title: 'Rando-course & bâtons', zone: 'Z2', defaultMin: 150, description: 'Alternance marche rapide avec bâtons en montée >15% et relance sur crête.' },
      { type: 'Ultra', title: 'Bloc week-end Ultra-trail', zone: 'Z2', defaultMin: 210, description: 'Sortie longue montagne avec ravitaillement toutes les 45 min (50g glucides/h).' }
    ]
  },
  road_cycling: {
    id: 'road_cycling',
    label: 'Vélo de route',
    category: 'endurance',
    primaryMetric: 'Puissance (W) & Cadence (rpm)',
    sessionTypes: [
      { type: 'Endurance', title: 'Endurance foncière route', zone: 'Z2', defaultMin: 120, description: 'Cadence 85-95 rpm en souplesse, maintien Z2.' },
      { type: 'Force', title: 'Force sous-maximale en bosse', zone: 'Z3', defaultMin: 80, description: '5x5 min braquet lourd (55-60 rpm) assis sur la selle.' },
      { type: 'PMA', title: 'Intervalles PMA', zone: 'Z5', defaultMin: 75, description: '2 séries de 6x1 min à 110% FTP / 1 min souple.' },
      { type: 'Seuil', title: 'Seuil FTP continu', zone: 'Z4', defaultMin: 90, description: '2x20 min à 95-100% FTP, récupération 5 min.' }
    ]
  },
  mtb: {
    id: 'mtb',
    label: 'VTT',
    category: 'montagne',
    primaryMetric: 'Puissance explosive & Pilotage',
    sessionTypes: [
      { type: 'Endurance', title: 'Sortie VTT cross-country', zone: 'Z2', defaultMin: 100, description: 'Enchaînement singles et relances fluides.' },
      { type: 'Puissance', title: 'Relances courtes explosivité', zone: 'Z5', defaultMin: 75, description: '12x30s sprint en sortie de virage + 2 min récupération.' }
    ]
  },
  gravel: {
    id: 'gravel',
    label: 'Gravel',
    category: 'endurance',
    primaryMetric: 'Distance & D+ mixte',
    sessionTypes: [
      { type: 'Sortie longue', title: 'Aventure Gravel endurance', zone: 'Z2', defaultMin: 150, description: 'Pistes roulantes et chemins forestiers à allure régulière.' },
      { type: 'Seuil', title: 'Tempo Gravel sur piste', zone: 'Z3', defaultMin: 90, description: '3x15 min tempo soutenu en position aérodynamique.' }
    ]
  },
  swimming: {
    id: 'swimming',
    label: 'Natation',
    category: 'endurance',
    primaryMetric: 'Allure /100m & SWOLF',
    sessionTypes: [
      { type: 'Technique', title: 'Éducatifs & glisse crawl', zone: 'Z1', defaultMin: 45, description: '400m échauffement + 8x50m rattrapé/poings fermés + 400m pull-buoy.' },
      { type: 'Endurance', title: 'Natation continue aérobie', zone: 'Z2', defaultMin: 55, description: '1500m à 2000m en respiration 3 temps régulière.' },
      { type: 'Vitesse', title: 'Séries fractionnées 100m', zone: 'Z4', defaultMin: 50, description: '10x100m allure seuil départ toutes les 2 min.' }
    ]
  },
  triathlon: {
    id: 'triathlon',
    label: 'Triathlon',
    category: 'endurance',
    primaryMetric: 'Enchaînements & Charge combinée',
    sessionTypes: [
      { type: 'Brick', title: 'Enchaînement Vélo + Course (Brick)', zone: 'Z3', defaultMin: 95, description: '60 min vélo tempo + transition rapide + 25 min course allure compétition.' },
      { type: 'Endurance', title: 'Double séance aérobie', zone: 'Z2', defaultMin: 90, description: '45 min natation technique + 45 min footing souple.' }
    ]
  },
  hiking: {
    id: 'hiking',
    label: 'Randonnée & Alpinisme',
    category: 'montagne',
    primaryMetric: 'Dénivelé cumulé & Autonomie',
    sessionTypes: [
      { type: 'Endurance', title: 'Randonnée montagne avec sac', zone: 'Z2', defaultMin: 180, description: 'Marche régulière en altitude avec portage 6-8 kg.' },
      { type: 'Cotes', title: 'Montée sèche dénivelé positif', zone: 'Z3', defaultMin: 110, description: '+800m à +1000m D+ continu à cadence régulière.' }
    ]
  },
  strength: {
    id: 'strength',
    label: 'Musculation',
    category: 'renforcement',
    primaryMetric: 'Tonnage & Répétitions',
    sessionTypes: [
      {
        type: 'Renforcement',
        title: 'Force fonctionnelle membres inférieurs',
        zone: 'Z3',
        defaultMin: 50,
        description: 'Développement de la force maximale et prévention des blessures.',
        exercises: ['Squat gobelet 4x10', 'Fentes marchées 3x12/jambe', 'Soulevé de terre roumain 4x8', 'Mollets debout 3x15']
      }
    ]
  },
  fitness: {
    id: 'fitness',
    label: 'Fitness & Cardio-training',
    category: 'renforcement',
    primaryMetric: 'Densité & Fréquence cardiaque',
    sessionTypes: [
      {
        type: 'Circuit',
        title: 'Circuit métabolique full-body',
        zone: 'Z3',
        defaultMin: 45,
        description: '4 tours de 45s effort / 15s récupération sur 6 ateliers.',
        exercises: ['Jumping jacks', 'Pompes', 'Gainage planche', 'Squats sautés', 'Mountain climbers', 'Rowing élastique']
      }
    ]
  },
  ppg: {
    id: 'ppg',
    label: 'Préparation physique générale (PPG)',
    category: 'renforcement',
    primaryMetric: 'Stabilité, gainage & mobilité',
    sessionTypes: [
      {
        type: 'Gainage',
        title: 'Gainage profond & proprioception',
        zone: 'Z1',
        defaultMin: 35,
        description: 'Stabilité du bassin et renforcement des chaînes croisées.',
        exercises: ['Planche frontale 3x45s', 'Planche latérale 3x35s/côté', 'Pont fessier unipodal 3x12', 'Équilibre unipodal yeux fermés 3x30s']
      },
      {
        type: 'Mobilite',
        title: 'Mobilité articulaire & étirements actifs',
        zone: 'Z1',
        defaultMin: 30,
        description: 'Ouverture de hanches, mobilité thoracique et relâchement post-séance.',
        exercises: ['Mobilité hanches 90/90', 'Chat-vache colonne', 'Étirement psoas dynamique', 'Auto-massage mollets/voûte plantaire']
      }
    ]
  },
  endurance_other: {
    id: 'endurance_other',
    label: 'Sports d’endurance complémentaires',
    category: 'endurance',
    primaryMetric: 'Temps en zone aérobie',
    sessionTypes: [
      { type: 'Endurance', title: 'Ski de fond / Rameur / Elliptique', zone: 'Z2', defaultMin: 60, description: 'Travail cardiovasculaire sans impact articulaire.' }
    ]
  }
};
