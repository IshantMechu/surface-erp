# Surface ERP

Granite & Tiles measurement calculator, permanent cloud history tracker, admin analytics dashboard, and interactive 360° panoramic surface viewer built with Expo + React Native Web + Firebase Firestore.

## Features

- **Granite & Tiles Calculators**: Area measurements with 2-decimal floor truncation, staircase & border rules, and PDF export/sharing.
- **Permanent Measurement History**: All saved measurement records are stored permanently in Firestore + local `AsyncStorage` (no auto-deletion timer).
- **Dummy Profiles & Admin Dashboard**: Pre-populated demo profiles (`Admin User`, `Alex Morgan`, `Jordan Lee`, `Sam Rivera`, `Casey Kim`, `Taylor Brooks`) and analytics demo data for the Progress/Admin tab.
- **Interactive 360° Surface Viewer**: WebGL Three.js equirectangular viewer with finger swipe, mouse drag, pinch/wheel zoom, auto-rotate toggle, and instant custom photo testing.

## Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure Google Firebase Cloud**
   - Create a new Firebase project in the [Firebase Console](https://console.firebase.google.com/) and enable **Cloud Firestore**.
   - Open `src/lib/firebase.ts` and replace `firebaseConfig` with your Web app's Firebase config.
   - Until configured, the app runs seamlessly with local `AsyncStorage` and seeded demo data.

3. **Panoramic Images (`assets/images/`)**
   - Configured with 4 high-resolution 4K 360° equirectangular scenes:
     - `pano_1_loft.jpg` (`render_1_loft.jpg`) — Wood & Brick Loft
     - `pano_2_studio.jpg` (`render_2_studio.jpg`) — Executive Parquet Lounge
     - `pano_3_living.jpg` (`render_3_living.jpg`) — Herringbone Marble Living
     - `pano_4_bath.jpg` (`render_4_bath.jpg`) — Grey Marble Bathroom

4. **Build for Web / Vercel**
   ```bash
   npm run build
   ```
   This exports the static web app to `dist/` and runs `scripts/inject_pwa.js` to configure PWA metadata, service worker caching, and `vercel.json` rewrites.
