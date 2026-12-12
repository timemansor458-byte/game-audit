# PROJECT_CONTEXT — Champions Arena 3D

> Developer handoff and technical architecture guide for **Champions Arena 3D** (3D car-soccer game for Desktop Web, Mobile Web, and Android Capacitor WebView).

---

## 1. Tech Stack & Runtime Versions

- **3D Engine**: `three` `^0.187.0` (`@types/three` `^0.187.0`), Three.js addons (`GLTFLoader`, `DRACOLoader`, `OrbitControls`, `RoomEnvironment`, `SkeletonUtils`).
- **UI Framework**: React `^19.0.1`, TypeScript `^7.0.2`, Tailwind CSS `^4.3.3`, `lucide-react`, `motion`.
- **Build & Dev Server**: Vite `^8.3.0` (`npm run build`), `tsx` + Express `^4.21.2` + `ws` `^8.23.0` (`server.ts`, port `3000`).
- **Backend / Realtime / Social**:
  - Custom Express + WebSocket server (`server.ts`) for room relay, matchmaking queue, social profiles/cloud save (`.data/social-store.json`), and FCM HTTP v1 push delivery.
  - Firebase SDK `^13.4.0` (`firebase/auth` + `firebase/database` RTDB in `src/stadium/firebaseClient.ts`), configured via `firebase-applet-config.json` (`projectId: responsible-vista-m6shk`).
  - Note: `firebase-blueprint.json` and `firestore.rules` also exist in the repo root defining Firestore schemas, while active client signaling & lobby/profile sync in `src/stadium/firebaseClient.ts` uses Firebase Realtime Database (`getDatabase(app)`).
- **Android Packaging**: Capacitor `^9.1.1` (`capacitor.config.ts`, `appId: com.championsarena.soccer3d`, `webDir: dist`, `androidScheme: https`), `@capacitor-firebase/authentication`, `@capacitor/haptics`, `@capacitor/local-notifications`, `@capacitor/push-notifications`, plus GitHub Actions workflow `.github/workflows/android-build.yml`.

---

## 2. Project Directory Structure

- `/server.ts` — Unified Express HTTP API, static asset server (`dist/`), and WebSocket multiplayer/social relay server.
- `/src/App.tsx` — Main React UI orchestrator (menus, garage/shop, ranked screen, friends/invites, LAN/P2P modal wiring, match HUD, touch controls, replay overlay, notification banners).
- `/src/stadium/` — Core 3D game engine & networking modules:
  - `StadiumScene.ts` — Main Three.js scene, renderer, camera presets, fixed-step car/ball/arena physics simulation, host-authoritative snapshot broadcast, guest prediction/reconciliation/interpolation, replay recording/playback, and WebGL lifecycle.
  - `car.ts` — Vehicle physics (ground sticky force, wheel ray suspension, jump/double-jump/flip, supersonic boost, drift, OBB nudge) + shared DRACO/GLTF loader cache & procedural/GLB visual assembly.
  - `carModels3D.ts`, `carParts3D.ts`, `carCosmetics3D.ts` — Procedural car chassis, shared wheel geometries, roof toppers, antennas, decals, spoilers, exhausts.
  - `ball.ts`, `arenaStructure.ts`, `turfAndField.ts`, `boostPads.ts`, `crowd.ts`, `weather.ts`, `goalExplosion.ts`, `textures.ts` — Arena geometry/UVs, ball physics & trails, animated stadium crowd, weather particles, boost pad pickups, and goal explosions.
  - `multiplayer.ts` — `LanMultiplayerClient` supporting WebSocket server rooms AND direct WebRTC P2P (`Offline Hotspot QR/Token` + `Firebase RTDB Online Signaling`).
  - `firebaseClient.ts`, `socialFirebase.ts` — Firebase Auth & RTDB signaling (`lobbyInvites`, `presence`, `friendRequests`, `leaderboard`) and social state manager.
  - `audio.ts` — Web Audio API engine (pre-baked offline stadium soundtrack, engine RPM loops, supersonic/jump/flip/explosion SFX, crowd dynamics).
  - `aiBrain.ts`, `constants.ts`, `physicsConfig.ts`, `replay.ts`, `gamepad.ts`, `haptics.ts`, `liveOps.ts`, `notifications.ts`, `progression.ts`, `rankedSystem.ts`, `settings.ts`, `types.ts`, `serverEndpoint.ts`.
  - `carThumbnails.ts`, `partThumbnails.ts` — Offscreen thumbnail generators with `dispose()` + `forceContextLoss()`.
- `/src/components/` — UI modals & overlays (`LanMultiplayerModal.tsx`, `CarPreview3D.tsx`, `GoalExplosionPreviewModal.tsx`, `MobileControls.tsx`, `FriendsDrawer.tsx`, `RankedScreen.tsx`, `TeamSelectModal.tsx`, `ScoreboardOverlay.tsx`, etc.).
- `/public/` — Static 3D assets (`models/*.glb`, `models/vip/*.glb`, `models/octane/scene.gltf`, `/draco/` decoders), audio files (`/audio/*.wav`), PWA manifest & service worker (`sw.js`).

---

## 3. Multiplayer & WebRTC Architecture

`LanMultiplayerClient` (`src/stadium/multiplayer.ts`) supports two transport modes:

1. **WebSocket Room Server (`ws` mode via `server.ts`)**:
   - Used for 4-digit room codes, room discovery, ranked/casual Quick Match, and WebSocket relay fallback.
   - `server.ts` enforces room ownership, password verification, disconnect grace windows (`HOST_DISCONNECT_GRACE_MS`, `GUEST_DISCONNECT_GRACE_MS`), and socket `bufferedAmount` backpressure (`guest_input < 12288`, `state_sync <= 24576`).

2. **WebRTC Peer-to-Peer (`p2p` mode)**:
   - **Dual DataChannels**:
     - `ctrl` (`{ ordered: true }`): Room handshake (`p2p_hello`, `room_joined`, `team_assigned`, `roster_updated`, `match_started`), discrete `jumpSeq` edge changes, quick chat, ping/pong, rematch votes.
     - `sync` (`{ ordered: false, maxRetransmits: 0 }`): High-frequency continuous `state_sync` snapshots from host and continuous 60Hz `guest_input` ticks from guest (eliminating head-of-line blocking on packet loss while preserving monotonic `seq` + reliable `jumpSeq` changes).
   - **Signaling Paths**:
     - **Offline / Hotspot P2P**: Manual/QR compressed SDP token exchange (`createP2POffer` / `acceptP2POfferAndCreateAnswer` / `completeP2PAnswer`).
     - **Online Cloud Lobby Invite P2P**: Firebase RTDB `lobbyInvites/{inviteId}` (`createOnlineOffer` / `acceptOnlineOfferAndCreateAnswer` / `completeOnlineAnswer` + serialized trickle ICE arrays `hostIce` / `guestIce` in `firebaseClient.ts`).
   - **STUN / TURN Configuration**:
     - Public STUN servers are configured in `getPublicIceServers()`.
     - Cross-carrier / symmetric-NAT online P2P requires a real TURN server configured via client env vars:
       - `VITE_TURN_URL`
       - `VITE_TURN_USERNAME`
       - `VITE_TURN_CREDENTIAL`
     - Leave empty when not using TURN; do not commit real TURN credentials to source control.

---

## 4. Applied Fixes & Improvements

### Multiplayer, Signaling & Transport
1. **Early Trickle ICE Buffering (`src/stadium/multiplayer.ts`)**:
   - Added per-peer `pendingIceCandidates` (Host) and `p2pGuestPendingIce` (Guest) queues so ICE candidates arriving before `setRemoteDescription` are buffered and flushed immediately once the remote SDP is applied (`completeOnlineAnswer`, `completeP2PAnswer`, `acceptOnlineOfferAndCreateAnswer`, `acceptP2POfferAndCreateAnswer`).
2. **Firebase RTDB ICE Write Serialization (`src/stadium/firebaseClient.ts`)**:
   - Added per-`(inviteId, side)` promise serialization in `pushCloudLobbyIce` to prevent concurrent `onicecandidate` events from racing `get()` + `update()` and overwriting each other.
3. **Transient `disconnected` ICE Recovery (`src/stadium/multiplayer.ts`)**:
   - Added `connectionstatechange` / `iceconnectionstatechange` recovery timers for Host and Guest peer connections plus full SDP Offer/Answer ICE-restart renegotiation (`createOffer({ iceRestart: true })`, Host impolite / Guest polite rollback via `resolvePerfectNegotiationOffer`, FNV-1a dedup across dual in-band `ctrl` DataChannel + out-of-band Express `/api/social/lobby-renegotiate` and chunked Firebase RTDB `__RNG__|` signaling).
   - Removed premature 45s/65s active-session ICE/renegotiation cutoffs in `src/App.tsx`, tying listener teardown to peer disconnect / `cleanupP2P()`, and added bounded FIFO rotation on full ICE arrays after handshake so restart candidates are preserved.
4. **DataChannel Head-of-Line Blocking & Backpressure (`src/stadium/multiplayer.ts`, `server.ts`)**:
   - Routed continuous 60Hz `guest_input` packets over the unordered `sync` channel when open while ensuring `jumpSeq` rising changes always transmit via reliable `ctrl` (`bufferedAmount < 12288`).
   - Lowered `state_sync` backpressure thresholds to `24576` bytes on both DataChannel (`sync`) and Express WS relay (`server.ts`), and tightened fallback `ctrl` cap to `12288`.
5. **P2P Handshake Retry Cleanup (`src/stadium/multiplayer.ts`)**:
   - Stopped `helloRetryTimer` immediately on `room_joined`, `room_closed`, and offer-acceptance errors in `acceptP2POfferAndCreateAnswer` and `acceptOnlineOfferAndCreateAnswer`.
6. **TURN Environment Documentation (`.env.example`)**:
   - Documented `VITE_TURN_URL`, `VITE_TURN_USERNAME`, and `VITE_TURN_CREDENTIAL` as optional empty placeholders.

### Three.js Rendering & WebGL Context Management
1. **Disabled `preserveDrawingBuffer` on Main Gameplay Canvas + Synchronous Screenshot Helper (`src/stadium/StadiumScene.ts`, `src/stadium/types.ts`)**:
   - Kept `preserveDrawingBuffer: false` on the main gameplay renderer for mobile tile-GPU efficiency, kept `preserveDrawingBuffer: true` with immediate disposal + `forceContextLoss()` on offscreen `carThumbnails.ts` and `partThumbnails.ts`, and added `StadiumController.captureScreenshotDataUrl()` to render synchronously right before reading `toDataURL()`.
2. **Goal Explosion Preview Modal Context Release & Restore (`src/components/GoalExplosionPreviewModal.tsx`)**:
   - Regenerated `envRT` (`PMREMGenerator` + `RoomEnvironment`) on `webglcontextrestored`.
   - Added `renderer.forceContextLoss()` (when `!isContextLost`) during modal cleanup to prevent WebGL context exhaustion on Android WebView and mobile browsers after repeated modal opens.

### Universal Responsive UI & Typography (`src/index.css`, `src/App.tsx`, `src/components/*`)
- Added viewport screen-tier attributes (`data-screen-tier`, `data-short-landscape`, `data-portrait`) calibrated in `App.tsx`, clamped base `html` font-size scaling (`0.74rem+`), `--vp-w`/`--vp-h` modal containment across both native and CSS-rotated landscape viewports, two-column compact-landscape `PauseModal` layout, and wrapping responsive button grids (`pause-quality-grid`, `short-landscape-two-col`) preventing text clipping and vertical cut-offs.

---

## 5. Scripts & Build Workflows

- **Development server**: `npm run dev` (`tsx server.ts`, listens on port `3000` with Vite middleware).
- **Typecheck**: `npm run lint` (`tsc --noEmit`).
- **Production build**: `npm run build` (`vite build` -> outputs static bundle + `src/assets` to `dist/`).
- **Production server**: `npm run start` (`node server.ts`).
- **Android Capacitor sync & APK**:
  - Handled automatically via `.github/workflows/android-build.yml` (`npm ci` -> `npm run build` -> `npx cap add android` / `npx cap sync android` -> Gradle debug APK).

---

## 6. Verification Scope & Manual Hardware Tests Required

Verified in this environment:
- `npx tsc --noEmit` (TypeScript type checking)
- `npm run lint`
- `npm run build` (Vite production bundle)
- Dynamic Node/Express integration test covering live WebSocket room lifecycle (`create_room`, `join_room`, `select_team`, `start_match`, `guest_input`, `state_sync`, `ping`/`pong`), `/api/social/lobby-renegotiate` + rotated ICE HTTP/WS signaling, Firebase RTDB `__RNG__|` chunk split/reassembly, and Perfect Negotiation glare transitions.

Cannot be automated in this single-container Linux environment and should be tested on physical devices:
1. **Two-device Online P2P** across separate mobile/Wi-Fi networks (including live Wi-Fi↔4G network-switch ICE-restart handoff and TURN behavior behind symmetric carrier NATs).
2. **Two-device Offline Hotspot / QR P2P** between two Android phones / browsers on the same hotspot.
3. **Android WebView / Capacitor APK runtime**: Touch multi-pointer HUD, WebGL context restore on background/resume (`onPause` / `onResume`), WebAudio unlock & suspend, physical compact-phone visual inspection, and hardware back/orientation behavior.
4. **Live Firebase RTDB Signaling & Auth**: End-to-end Google sign-in + `lobbyInvites` handshake against the configured Firebase project (`responsible-vista-m6shk`).
