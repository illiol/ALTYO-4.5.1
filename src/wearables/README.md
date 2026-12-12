# Wearables & Strava Multi-Provider Connector Pack

Architecture complète prête à intégrer (Backend Supabase + TypeScript + Pont mobile Android Health Connect) pour synchroniser **Strava** et **l'ensemble des montres et capteurs du marché**.

## Couverture des APIs incluses

### 1. APIs Cloud OAuth2 + Webhooks (Serveur à Serveur)
- **Strava** (`providers/strava.ts`) : Activités, segments, métriques cardio/puissance/dénivelé, webhooks push.
- **Garmin Connect** (`providers/garmin.ts`) : Garmin Health & Activity API (activités, dailies, sommeil, HRV, stress).
- **Polar AccessLink** (`providers/polar.ts`) : Exercices, activité quotidienne, Nightly Recharge.
- **Suunto Cloud API** (`providers/suunto.ts`) : Entraînements multisports, traces, métriques cardio.
- **COROS Open API** (`providers/coros.ts`) : Activités endurance, puissance, dénivelé, données quotidiennes.
- **Fitbit / Google Health API** (`providers/fitbit_google_health.ts`) : Montres Fitbit et Google Pixel Watch.
- **Withings API** (`providers/withings.ts`) : Montres hybrides ScanWatch, balances, sommeil.
- **Oura Cloud API v2** (`providers/oura_whoop_ultrahuman_wahoo.ts`) : Bagues Oura (sommeil, readiness, activités).
- **WHOOP Developer API** (`providers/oura_whoop_ultrahuman_wahoo.ts`) : Bracelets WHOOP (strain, recovery, HRV, sommeil).
- **Wahoo Cloud API** (`providers/oura_whoop_ultrahuman_wahoo.ts`) : Montres ELEMNT RIVAL et compteurs vélo.
- **Ultrahuman Partner API** (`providers/oura_whoop_ultrahuman_wahoo.ts`) : Bagues Ultrahuman Ring AIR.

### 2. SDKs Locaux Mobile (Pour les marques sans API Cloud publique)
- **Android Health Connect** (`android_health_connect/HealthConnectBridge.kt`) : Récupère en un seul point les données de **Samsung Galaxy Watch** (Samsung Health), **Amazfit / Zepp**, **Xiaomi / Mi Fitness**, **Huawei Watch**, **Pixel Watch**, ainsi que la synchro locale Garmin/Polar/Coros/Suunto.
- **Apple HealthKit** (déclaré dans `providers_registry.ts`) : Requis côté iOS pour **Apple Watch**.

## Déploiement rapide
1. Exécuter `supabase/001_wearables_schema.sql` dans l'éditeur SQL Supabase.
2. Configurer les clés OAuth dans `.env` (voir `.env.example`).
3. Déployer les Edge Functions `supabase/wearables-oauth.ts` et `supabase/wearables-webhook.ts`.
4. Intégrer `HealthConnectBridge.kt` dans le module Android pour couvrir Samsung, Amazfit, Xiaomi et Huawei.
