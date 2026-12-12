# ALTYO V4.5 — Coach Sportif Intelligent Multisport & Cartographie 2D/3D

Application mobile hybride (React + TypeScript + Tailwind + MapLibre GL 3D + Capacitor Android + Supabase).

## Nouveautés V4.5 (Ergonomie, Performance & Fluidité)
- **Navigation mobile ergonomique en 5 onglets fixes** (`Accueil`, `Plan`, `Activités`, `Forme & Coach`, `Profil`) avec sous-vues claires et zone tactile sécurisée (`safe-area-inset`).
- **Moteur cartographique 2D/3D unifié MapLibre GL** : bascule instantanée Relief 3D / Carte 2D, décimation intelligente des traces denses (900 pts max) et lecture fluide 60 FPS via `requestAnimationFrame`.
- **Cockpit Accueil** : séance du jour à valider en un geste, score d'état de forme (`/100`), alertes du Coach IA, saisie manuelle d'activité et bouton **Replay 3D** direct.
- **Synchronisation hybride & Backup JSON** : stockage hors-ligne immédiat, synchronisation cloud Supabase automatique dès que les secrets sont renseignés, mise à jour automatique des objectifs et export/restauration `.json`.

## Compilation APK sur GitHub Actions
1. Déposez l'intégralité du contenu de ce dépôt à la **racine** de votre dépôt GitHub (`package.json` et `.github/workflows/build-apk.yml` au premier niveau).
2. *(Optionnel)* Renseignez vos secrets dans **Settings > Secrets and variables > Actions** (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, clés OAuth montres). Sans secrets, l'application fonctionne intégralement en mode local hors-ligne + Mode Démo.
3. Lancez le workflow **Build ALTYO V4.5 APK** dans l'onglet **Actions** et téléchargez l'artefact `ALTYO-V4.5-debug-apk`.
