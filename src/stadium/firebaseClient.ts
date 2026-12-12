import { Capacitor } from '@capacitor/core';
import {
  FirebaseAuthentication,
  type SignInWithGoogleOptions,
} from '@capacitor-firebase/authentication';
import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  getAuth,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  DataSnapshot,
  equalTo,
  get,
  getDatabase,
  limitToLast,
  onDisconnect,
  onValue,
  orderByChild,
  query,
  ref,
  remove,
  serverTimestamp,
  set,
  update,
} from 'firebase/database';
import firebaseConfig from '../../firebase-applet-config.json';
import { normalizeNumericPlayerId } from './progression';

export const OFFICIAL_HOSTED_WEB_URL = 'https://taime-a15af.firebaseapp.com';
const GOOGLE_WEB_CLIENT_ID =
  (firebaseConfig as { oAuthClientId?: string }).oAuthClientId ||
  '781300893056-sqq3n1ps8ual4kbolk4jq5imj0j5vd0d.apps.googleusercontent.com';

const app = initializeApp(firebaseConfig);
export const rtdb = getDatabase(app);
export const db = rtdb;
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function getAuthOriginDiagnostics(): {
  host: string;
  hostname: string;
  protocol: string;
  isPackagedWrapper: boolean;
  isIframe: boolean;
} {
  if (typeof window === 'undefined') {
    return {
      host: '',
      hostname: '',
      protocol: '',
      isPackagedWrapper: false,
      isIframe: false,
    };
  }
  const host = window.location.host || '';
  const hostname = window.location.hostname || '';
  const protocol = window.location.protocol || '';
  const isLocalhost = /^(localhost|127\.0\.0\.1)$/i.test(hostname);
  const isPackagedWrapper =
    !isLocalhost &&
    (protocol === 'file:' ||
      protocol === 'capacitor:' ||
      protocol === 'ionic:' ||
      /^appassets\.androidplatform\.net$/i.test(hostname));
  let isIframe = false;
  try {
    isIframe = window.self !== window.top;
  } catch {
    isIframe = true;
  }
  return { host, hostname, protocol, isPackagedWrapper, isIframe };
}

function formatGoogleAuthError(err: unknown): {
  error: string;
  errorCode: 'unauthorized-domain' | 'unsupported-origin' | 'popup-blocked' | 'cancelled' | 'network' | 'unknown';
  blockedHost?: string;
} {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code || '') : '';
  const msg = err instanceof Error ? err.message : String(err || '');
  const combined = `${code} ${msg}`.toLowerCase();
  const originInfo = getAuthOriginDiagnostics();

  if (combined.includes('unauthorized-domain')) {
    return {
      errorCode: 'unauthorized-domain',
      blockedHost: originInfo.hostname || originInfo.host || originInfo.protocol,
      error: originInfo.hostname
        ? `نطاق هذا البناء (${originInfo.hostname}) غير مضاف في النطاقات المصرح بها في Firebase Auth — أضفه في Firebase Console -> Authentication -> Settings -> Authorized domains.`
        : `نطاق هذا البناء غير مصرح به في Firebase Auth — أضفه في Firebase Console -> Authentication -> Settings -> Authorized domains.`,
    };
  }
  if (
    combined.includes('popup-closed-by-user') ||
    combined.includes('cancelled-popup-request') ||
    combined.includes('sign_in_cancelled') ||
    combined.includes('canceled') ||
    combined.includes('cancelled') ||
    combined.includes('12501') ||
    combined.includes('no credential available')
  ) {
    return {
      errorCode: 'cancelled',
      error: 'تم إلغاء تسجيل دخول Google قبل إتمام العملية — اضغط مرة أخرى للمحاولة.',
    };
  }
  if (combined.includes('popup-blocked')) {
    return {
      errorCode: 'popup-blocked',
      error: 'المتصفح منع فتح نافذة تسجيل الدخول — يرجى السماح بالنوافذ المنبثقة والمحاولة مرة أخرى.',
    };
  }
  if (
    combined.includes('developer_error') ||
    /\b10:\s/.test(combined) ||
    combined.includes('apiException: 10'.toLowerCase()) ||
    combined.includes('missing or invalid')
  ) {
    return {
      errorCode: 'unsupported-origin',
      blockedHost: originInfo.hostname || originInfo.host || originInfo.protocol,
      error:
        'تعذر التحقق من توقيع تطبيق الأندرويد (SHA-1) — تأكد من إضافة بصمة SHA-1 وملف google-services.json في إعدادات مشروع Firebase.',
    };
  }
  if (
    combined.includes('invalid-action-code') ||
    combined.includes('missing-or-invalid-nonce') ||
    combined.includes('requested action is invalid')
  ) {
    return {
      errorCode: 'unsupported-origin',
      blockedHost: originInfo.hostname || originInfo.host || originInfo.protocol,
      error:
        'تعذر إتمام تسجيل دخول Google — تأكد من إضافة نطاق التطبيق في Firebase Console -> Authorized domains.',
    };
  }
  if (combined.includes('operation-not-supported-in-this-environment')) {
    return {
      errorCode: 'unsupported-origin',
      blockedHost: originInfo.hostname || originInfo.host || originInfo.protocol,
      error: `بيئة التشغيل الحالية (${originInfo.protocol}//${originInfo.host}) لا تدعم نافذة Google OAuth مباشرة — افتح اللعبة عبر HTTPS أو نطاق مصرح به في Firebase Console.`,
    };
  }
  if (combined.includes('invalid-credential')) {
    return {
      errorCode: 'unknown',
      error:
        'تعذر التحقق من بيانات اعتماد Google (auth/invalid-credential) — تأكد من مطابقة معرّف عميل الويب في إعدادات مشروع Firebase.',
    };
  }
  if (combined.includes('network-request-failed')) {
    return {
      errorCode: 'network',
      error: 'تعذر الاتصال بخوادم Google — تحقق من اتصالك بالإنترنت وحاول مجدداً.',
    };
  }
  return {
    errorCode: 'unknown',
    error: `تعذر إتمام تسجيل دخول Google (${code || msg || 'خطأ غير متوقع'}) — حاول مرة أخرى.`,
  };
}

function toCloudAuthUser(fbUser: User): CloudAuthUser {
  return {
    uid: fbUser.uid,
    email: (fbUser.email || '').slice(0, BLUEPRINT_LIMITS.EMAIL_MAX),
    displayName: clampDisplayName(fbUser.displayName || fbUser.email?.split('@')[0] || 'لاعب'),
    emailVerified:
      fbUser.emailVerified ||
      fbUser.providerData.some((p) => p.providerId === 'google.com'),
  };
}

export const BLUEPRINT_LIMITS = {
  UID_MAX: 128,
  UID_REGEX: /^[a-zA-Z0-9_\-]+$/,
  NUMERIC_ID_REGEX: /^[1-9][0-9]{5}$/,
  NAME_MAX: 40,
  STATUS_MAX: 60,
  EMAIL_MAX: 200,
  ROOM_NAME_MAX: 40,
  SDP_MIN: 20,
  SDP_MAX: 24000,
  ICE_LIST_MAX: 15,
  ICE_STR_MAX: 600,
  MAX_FRIENDS_QUERY: 50,
  MAX_INVITES_QUERY: 15,
} as const;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.warn('Realtime Database Warning:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function checkFirestoreConnection(): Promise<{
  reachable: boolean;
  detail: string;
}> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { reachable: false, detail: 'offline' };
  }
  try {
    const snap = await get(ref(rtdb, '.info/connected'));
    if (snap.val() === true) {
      return { reachable: true, detail: 'Realtime Database reachable' };
    }
    // Probe a lightweight path in case socket is still handshaking
    await get(ref(rtdb, 'test/connection'));
    return { reachable: true, detail: 'Realtime Database reachable' };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error || '');
    if (/permission[_ -]?denied/i.test(msg)) {
      return { reachable: true, detail: 'Realtime Database reachable (rules active)' };
    }
    return { reachable: false, detail: msg || 'Realtime Database offline' };
  }
}

export function subscribeToRtdbConnected(onConnected: (connected: boolean) => void): () => void {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    onConnected(false);
  }
  try {
    const connRef = ref(rtdb, '.info/connected');
    return onValue(
      connRef,
      (snap) => {
        onConnected(snap.val() === true);
      },
      () => {
        onConnected(false);
      }
    );
  } catch {
    onConnected(false);
    return () => undefined;
  }
}

if (typeof navigator === 'undefined' || navigator.onLine !== false) {
  void checkFirestoreConnection();
}

export interface CloudAuthUser {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
}

export interface CloudFriendRecord {
  friendNumericId: string;
  friendUid?: string;
  friendName: string;
  statusText: string;
  updatedAtMs: number;
}

export interface CloudIncomingRequestRecord {
  requestId: string;
  fromUid: string;
  fromNumericId: string;
  fromName: string;
  createdAtMs: number;
}

export interface CloudOutgoingRequestRecord {
  requestId: string;
  toUid: string;
  toNumericId: string;
  toName: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  createdAtMs: number;
}

export interface CloudPublicProfile {
  numericId: string;
  ownerUid: string;
  name: string;
  statusText: string;
  online: boolean;
  updatedAtMs: number;
}

export interface CloudLobbyInviteRecord {
  inviteId: string;
  fromUid: string;
  fromNumericId: string;
  fromName: string;
  toUid: string;
  toNumericId: string;
  toName: string;
  roomName: string;
  mapTheme: 'orbital' | 'cyber' | 'sunset';
  arenaLayout: 'classic' | 'long' | 'compact' | 'wide' | 'grand' | 'oasis' | 'skydeck';
  durationSec: 180 | 300;
  matchSize: '1v1' | '2v2' | '3v3' | '4v4';
  botFill: boolean;
  offerSdp: string;
  answerSdp: string;
  hostIce: string[];
  guestIce: string[];
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  createdAtMs: number;
}

export interface CloudRenegotiationSignal {
  seq: number;
  fromSide: 'host' | 'guest';
  kind: 'offer' | 'answer';
  sdp: string;
}

export interface CloudRenegotiationChunk {
  seq: number;
  fromSide: 'host' | 'guest';
  kind: 'offer' | 'answer';
  idx: number;
  total: number;
  payload: string;
}

const RENEG_CHUNK_PREFIX = '__RNG__|';
const RENEG_CHUNK_PAYLOAD_MAX = 530;

export function isRenegotiationChunkStr(raw: string): boolean {
  return typeof raw === 'string' && raw.startsWith(RENEG_CHUNK_PREFIX);
}

export function encodeRenegotiationChunks(
  seq: number,
  fromSide: 'host' | 'guest',
  kind: 'offer' | 'answer',
  sdp: string
): string[] {
  const cleanSdp = String(sdp || '').slice(0, BLUEPRINT_LIMITS.SDP_MAX);
  if (cleanSdp.length < BLUEPRINT_LIMITS.SDP_MIN) return [];
  const total = Math.max(1, Math.ceil(cleanSdp.length / RENEG_CHUNK_PAYLOAD_MAX));
  if (total > BLUEPRINT_LIMITS.ICE_LIST_MAX) return [];
  const sideCode = fromSide === 'host' ? 'h' : 'g';
  const kindCode = kind === 'offer' ? 'o' : 'a';
  const chunks: string[] = [];
  for (let idx = 0; idx < total; idx++) {
    const start = idx * RENEG_CHUNK_PAYLOAD_MAX;
    const payload = cleanSdp.slice(start, start + RENEG_CHUNK_PAYLOAD_MAX);
    const entry = `${RENEG_CHUNK_PREFIX}${seq}|${sideCode}|${kindCode}|${idx}/${total}|${payload}`;
    if (entry.length > BLUEPRINT_LIMITS.ICE_STR_MAX) return [];
    chunks.push(entry);
  }
  return chunks;
}

export function parseRenegotiationChunkStr(raw: string): CloudRenegotiationChunk | null {
  if (!isRenegotiationChunkStr(raw)) return null;
  // Format: __RNG__|<seq>|<h|g>|<o|a>|<idx>/<total>|<payload>
  let p1 = raw.indexOf('|', RENEG_CHUNK_PREFIX.length);
  if (p1 === -1) return null;
  const seq = Number(raw.slice(RENEG_CHUNK_PREFIX.length, p1));
  if (!Number.isInteger(seq) || seq <= 0) return null;

  const p2 = raw.indexOf('|', p1 + 1);
  if (p2 === -1) return null;
  const sideStr = raw.slice(p1 + 1, p2);
  if (sideStr !== 'h' && sideStr !== 'g') return null;

  const p3 = raw.indexOf('|', p2 + 1);
  if (p3 === -1) return null;
  const kindStr = raw.slice(p2 + 1, p3);
  if (kindStr !== 'o' && kindStr !== 'a') return null;

  const p4 = raw.indexOf('|', p3 + 1);
  if (p4 === -1) return null;
  const frac = raw.slice(p3 + 1, p4);
  const slash = frac.indexOf('/');
  if (slash === -1) return null;
  const idx = Number(frac.slice(0, slash));
  const total = Number(frac.slice(slash + 1));
  if (
    !Number.isInteger(idx) ||
    !Number.isInteger(total) ||
    total <= 0 ||
    total > BLUEPRINT_LIMITS.ICE_LIST_MAX ||
    idx < 0 ||
    idx >= total
  ) {
    return null;
  }
  const payload = raw.slice(p4 + 1);
  return {
    seq,
    fromSide: sideStr === 'h' ? 'host' : 'guest',
    kind: kindStr === 'o' ? 'offer' : 'answer',
    idx,
    total,
    payload,
  };
}

export function collectRenegotiationSignals(
  items: string[],
  emittedKeys: Set<string>,
  buffers: Map<string, { total: number; parts: Array<string | undefined>; seq: number; fromSide: 'host' | 'guest'; kind: 'offer' | 'answer' }>
): CloudRenegotiationSignal[] {
  const ready: CloudRenegotiationSignal[] = [];
  for (const raw of items) {
    const chunk = parseRenegotiationChunkStr(raw);
    if (!chunk) continue;
    const key = `${chunk.fromSide}:${chunk.seq}:${chunk.kind}`;
    if (emittedKeys.has(key)) continue;
    let buf = buffers.get(key);
    if (!buf || buf.total !== chunk.total) {
      buf = {
        total: chunk.total,
        parts: new Array<string | undefined>(chunk.total),
        seq: chunk.seq,
        fromSide: chunk.fromSide,
        kind: chunk.kind,
      };
      buffers.set(key, buf);
    }
    buf.parts[chunk.idx] = chunk.payload;
    let complete = true;
    for (let i = 0; i < buf.total; i++) {
      if (buf.parts[i] === undefined) {
        complete = false;
        break;
      }
    }
    if (complete) {
      emittedKeys.add(key);
      buffers.delete(key);
      const sdp = buf.parts.join('');
      if (sdp.length >= BLUEPRINT_LIMITS.SDP_MIN) {
        ready.push({
          seq: buf.seq,
          fromSide: buf.fromSide,
          kind: buf.kind,
          sdp,
        });
      }
    }
  }
  ready.sort((a, b) => a.seq - b.seq);
  return ready;
}

export function serializeIceCandidateStr(cand: RTCIceCandidateInit): string | null {
  const candidate = typeof cand.candidate === 'string' ? cand.candidate.trim() : '';
  if (!candidate) return null;
  const sdpMid = typeof cand.sdpMid === 'string' ? cand.sdpMid.slice(0, 32) : '';
  const mLine =
    typeof cand.sdpMLineIndex === 'number' && Number.isFinite(cand.sdpMLineIndex)
      ? String(cand.sdpMLineIndex)
      : '';
  const encoded = `${sdpMid}\n${mLine}\n${candidate}`;
  if (encoded.length > BLUEPRINT_LIMITS.ICE_STR_MAX) return null;
  return encoded;
}

export function parseIceCandidateStr(raw: string): RTCIceCandidateInit | null {
  if (typeof raw !== 'string' || !raw || isRenegotiationChunkStr(raw)) return null;
  const parts = raw.split('\n');
  if (parts.length < 3) return null;
  const sdpMid = parts[0] || undefined;
  const mLineNum = parts[1] !== '' ? Number(parts[1]) : undefined;
  const candidate = parts.slice(2).join('\n');
  if (!candidate) return null;
  return {
    candidate,
    ...(sdpMid !== undefined ? { sdpMid } : {}),
    ...(mLineNum !== undefined && Number.isFinite(mLineNum) ? { sdpMLineIndex: mLineNum } : {}),
  };
}

function clampDisplayName(raw: string): string {
  const clean = String(raw || 'لاعب').trim().slice(0, BLUEPRINT_LIMITS.NAME_MAX);
  return clean || 'لاعب';
}

function clampStatusText(raw: string): string {
  return String(raw || '').trim().slice(0, BLUEPRINT_LIMITS.STATUS_MAX);
}

function generateFreshNumericId(): string {
  const buf = new Uint32Array(1);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(buf);
  } else {
    buf[0] = Math.floor(Math.random() * 0xffffffff);
  }
  return String(100000 + (buf[0] % 900000));
}

function timestampToMs(ts: unknown): number {
  if (typeof ts === 'number' && Number.isFinite(ts)) return ts;
  return Date.now();
}

function asRecord(snap: DataSnapshot): Record<string, unknown> | null {
  const val = snap.val();
  if (!val || typeof val !== 'object' || Array.isArray(val)) return null;
  return val as Record<string, unknown>;
}

export function isValidBlueprintUid(uid: string): boolean {
  return uid.length >= 1 && uid.length <= BLUEPRINT_LIMITS.UID_MAX && BLUEPRINT_LIMITS.UID_REGEX.test(uid);
}

export function isValidBlueprintNumericId(id: string): boolean {
  return BLUEPRINT_LIMITS.NUMERIC_ID_REGEX.test(id);
}

export function subscribeToCloudAuth(
  onUpdate: (state: { authReady: boolean; user: CloudAuthUser | null }) => void
): () => void {
  return onAuthStateChanged(auth, (fbUser: User | null) => {
    if (!fbUser || !isValidBlueprintUid(fbUser.uid)) {
      onUpdate({ authReady: true, user: null });
      return;
    }
    const cloudUser = toCloudAuthUser(fbUser);
    if (!cloudUser.emailVerified) {
      onUpdate({ authReady: true, user: null });
      return;
    }
    onUpdate({
      authReady: true,
      user: cloudUser,
    });
  });
}

export interface GoogleSignInResult {
  ok: boolean;
  user?: CloudAuthUser;
  error?: string;
  errorCode?:
    | 'unauthorized-domain'
    | 'unsupported-origin'
    | 'popup-blocked'
    | 'cancelled'
    | 'network'
    | 'unknown';
  blockedHost?: string;
}

export async function signInWithGoogleForFriends(): Promise<GoogleSignInResult> {
  try {
    if (Capacitor.isNativePlatform()) {
      const nativeOptions = {
        serverClientId: GOOGLE_WEB_CLIENT_ID,
      } as SignInWithGoogleOptions & { serverClientId: string };
      const result = await FirebaseAuthentication.signInWithGoogle(nativeOptions);
      const idToken = result.credential?.idToken;
      if (!idToken) {
        return {
          ok: false,
          errorCode: 'unknown',
          error:
            'لم يُرجع تسجيل الدخول الأصلي عبر Google رمز idToken — تأكد من إضافة SHA-1 وملف google-services.json في إعدادات مشروع Firebase.',
        };
      }
      const credential = GoogleAuthProvider.credential(idToken);
      const fbCred = await signInWithCredential(auth, credential);
      if (!fbCred.user || !isValidBlueprintUid(fbCred.user.uid)) {
        return {
          ok: false,
          errorCode: 'unknown',
          error: 'معرّف حساب Google غير صالح.',
        };
      }
      return {
        ok: true,
        user: toCloudAuthUser(fbCred.user),
      };
    }

    const fbCred = await signInWithPopup(auth, googleProvider);
    if (!fbCred.user || !isValidBlueprintUid(fbCred.user.uid)) {
      return {
        ok: false,
        errorCode: 'unknown',
        error: 'معرّف حساب Google غير صالح.',
      };
    }
    return {
      ok: true,
      user: toCloudAuthUser(fbCred.user),
    };
  } catch (err) {
    return { ok: false, ...formatGoogleAuthError(err) };
  }
}

export async function signOutFromCloudFriends(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await FirebaseAuthentication.signOut().catch(() => {
      // ignore native sign-out issues and still clear Web SDK auth session
    });
  }
  await signOut(auth);
}

/**
 * Ensures /users/{uid} and /publicProfiles/{numericId} exist in Realtime Database.
 * Returns the user's permanent cloud 6-digit numericId.
 */
export async function ensureCloudUserAccount(params: {
  user: CloudAuthUser;
  preferredNumericId: string;
  displayName: string;
  statusText: string;
}): Promise<string> {
  const { user } = params;
  if (!isValidBlueprintUid(user.uid)) {
    throw new Error('Invalid Firebase UID');
  }
  const cleanName = clampDisplayName(params.displayName || user.displayName);
  const cleanStatus = clampStatusText(params.statusText || 'في اللوبي');
  const userPath = `users/${user.uid}`;
  const userRef = ref(rtdb, userPath);

  let existingNumericId: string | null = null;
  let existingDisplayName = '';

  try {
    const userSnap = await get(userRef);
    const data = asRecord(userSnap);
    if (data && typeof data.numericId === 'string' && isValidBlueprintNumericId(data.numericId)) {
      existingNumericId = data.numericId;
      existingDisplayName = typeof data.displayName === 'string' ? data.displayName : '';
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  let finalNumericId = existingNumericId;
  if (!finalNumericId) {
    let candidate = normalizeNumericPlayerId(params.preferredNumericId);
    if (!isValidBlueprintNumericId(candidate)) {
      candidate = generateFreshNumericId();
    }

    for (let attempt = 0; attempt < 4; attempt++) {
      const cardPath = `publicProfiles/${candidate}`;
      try {
        const cardSnap = await get(ref(rtdb, cardPath));
        const cardData = asRecord(cardSnap);
        if (!cardData || cardData.ownerUid === user.uid) {
          finalNumericId = candidate;
          break;
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, cardPath);
      }
      candidate = generateFreshNumericId();
    }
    if (!finalNumericId) {
      finalNumericId = generateFreshNumericId();
    }

    const userPayload: Record<string, unknown> = {
      uid: user.uid,
      numericId: finalNumericId,
      displayName: cleanName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (user.email && user.email.length >= 3) {
      userPayload.email = user.email.slice(0, BLUEPRINT_LIMITS.EMAIL_MAX);
    }

    try {
      await update(userRef, userPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
  } else if (existingDisplayName !== cleanName) {
    try {
      await update(userRef, {
        displayName: cleanName,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }
  }

  const cardPath = `publicProfiles/${finalNumericId}`;
  const cardRef = ref(rtdb, cardPath);
  try {
    const cardSnap = await get(cardRef);
    const prev = asRecord(cardSnap);
    if (!prev) {
      await set(cardRef, {
        numericId: finalNumericId,
        ownerUid: user.uid,
        name: cleanName,
        statusText: cleanStatus,
        online: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (prev.ownerUid === user.uid) {
      if (prev.name !== cleanName || prev.statusText !== cleanStatus || prev.online !== true) {
        await update(cardRef, {
          name: cleanName,
          statusText: cleanStatus,
          online: true,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, cardPath);
  }

  return finalNumericId;
}

export async function updateCloudPublicCard(params: {
  uid: string;
  numericId: string;
  name: string;
  statusText: string;
  online: boolean;
  forceHeartbeat?: boolean;
}): Promise<void> {
  if (!isValidBlueprintUid(params.uid) || !isValidBlueprintNumericId(params.numericId)) return;
  if (auth.currentUser?.uid !== params.uid) return;

  const cardPath = `publicProfiles/${params.numericId}`;
  const cardRef = ref(rtdb, cardPath);
  try {
    const snap = await get(cardRef);
    const prev = asRecord(snap);
    if (!prev || prev.ownerUid !== params.uid) return;
    const cleanName = clampDisplayName(params.name);
    const cleanStatus = clampStatusText(params.statusText);
    const prevUpdatedMs = timestampToMs(prev.updatedAt);
    const staleHeartbeat = params.forceHeartbeat && Date.now() - prevUpdatedMs > 40_000;
    if (
      !staleHeartbeat &&
      prev.name === cleanName &&
      prev.statusText === cleanStatus &&
      prev.online === params.online
    ) {
      return;
    }
    await update(cardRef, {
      name: cleanName,
      statusText: cleanStatus,
      online: Boolean(params.online),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, cardPath);
  }
}

export async function lookupCloudPlayerByNumericId(
  rawId: string
): Promise<CloudPublicProfile | null> {
  if (!auth.currentUser?.uid) return null;
  const cleanId = normalizeNumericPlayerId(rawId);
  if (!isValidBlueprintNumericId(cleanId)) return null;

  const cardPath = `publicProfiles/${cleanId}`;
  try {
    const snap = await get(ref(rtdb, cardPath));
    const d = asRecord(snap);
    if (!d) return null;
    if (typeof d.ownerUid !== 'string' || !isValidBlueprintUid(d.ownerUid)) return null;
    return {
      numericId: cleanId,
      ownerUid: d.ownerUid,
      name: clampDisplayName(typeof d.name === 'string' ? d.name : 'لاعب'),
      statusText: clampStatusText(typeof d.statusText === 'string' ? d.statusText : ''),
      online: Boolean(d.online),
      updatedAtMs: timestampToMs(d.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, cardPath);
  }
}

export async function fetchCloudPublicProfiles(
  numericIds: string[]
): Promise<Map<string, CloudPublicProfile>> {
  const result = new Map<string, CloudPublicProfile>();
  if (!auth.currentUser?.uid) return result;
  const uniqueIds = Array.from(
    new Set(
      numericIds
        .map((id) => normalizeNumericPlayerId(id))
        .filter((id) => isValidBlueprintNumericId(id))
    )
  ).slice(0, 25);

  await Promise.all(
    uniqueIds.map(async (cleanId) => {
      const cardPath = `publicProfiles/${cleanId}`;
      try {
        const snap = await get(ref(rtdb, cardPath));
        const d = asRecord(snap);
        if (!d) return;
        if (typeof d.ownerUid !== 'string' || !isValidBlueprintUid(d.ownerUid)) return;
        result.set(cleanId, {
          numericId: cleanId,
          ownerUid: d.ownerUid,
          name: clampDisplayName(typeof d.name === 'string' ? d.name : 'لاعب'),
          statusText: clampStatusText(typeof d.statusText === 'string' ? d.statusText : ''),
          online: Boolean(d.online),
          updatedAtMs: timestampToMs(d.updatedAt),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, cardPath);
      }
    })
  );
  return result;
}

export async function saveCloudFriend(params: {
  ownerUid: string;
  friendNumericId: string;
  friendName: string;
  friendUid?: string;
  statusText?: string;
}): Promise<void> {
  if (!isValidBlueprintUid(params.ownerUid) || !isValidBlueprintNumericId(params.friendNumericId)) {
    return;
  }
  if (auth.currentUser?.uid !== params.ownerUid) return;

  const friendPath = `users/${params.ownerUid}/friends/${params.friendNumericId}`;
  const friendRef = ref(rtdb, friendPath);
  const cleanName = clampDisplayName(params.friendName);
  const cleanStatus = clampStatusText(params.statusText || 'محفوظ سحابياً');
  const cleanFriendUid =
    params.friendUid && isValidBlueprintUid(params.friendUid) ? params.friendUid : undefined;

  try {
    const existing = await get(friendRef);
    const prev = asRecord(existing);
    if (!prev) {
      const payload: Record<string, unknown> = {
        ownerUid: params.ownerUid,
        friendNumericId: params.friendNumericId,
        friendName: cleanName,
        statusText: cleanStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanFriendUid) {
        payload.friendUid = cleanFriendUid;
      }
      await set(friendRef, payload);
    } else {
      const sameUid = (prev.friendUid || undefined) === cleanFriendUid;
      if (prev.friendName === cleanName && prev.statusText === cleanStatus && sameUid) {
        return;
      }
      const patch: Record<string, unknown> = {
        friendName: cleanName,
        statusText: cleanStatus,
        updatedAt: serverTimestamp(),
      };
      if (cleanFriendUid) {
        patch.friendUid = cleanFriendUid;
      }
      await update(friendRef, patch);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, friendPath);
  }
}

export async function deleteCloudFriend(ownerUid: string, friendNumericId: string): Promise<void> {
  if (!isValidBlueprintUid(ownerUid) || !isValidBlueprintNumericId(friendNumericId)) return;
  if (auth.currentUser?.uid !== ownerUid) return;

  const friendPath = `users/${ownerUid}/friends/${friendNumericId}`;
  try {
    await remove(ref(rtdb, friendPath));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, friendPath);
  }
}

export async function createCloudFriendRequest(params: {
  fromUid: string;
  fromNumericId: string;
  fromName: string;
  target: CloudPublicProfile;
}): Promise<{ ok: boolean; message: string }> {
  if (
    !isValidBlueprintUid(params.fromUid) ||
    !isValidBlueprintNumericId(params.fromNumericId) ||
    !isValidBlueprintUid(params.target.ownerUid) ||
    !isValidBlueprintNumericId(params.target.numericId)
  ) {
    return { ok: false, message: 'بيانات معرف اللاعب غير صالحة.' };
  }
  if (params.fromUid === params.target.ownerUid || params.fromNumericId === params.target.numericId) {
    return { ok: false, message: 'لا يمكنك إضافة نفسك!' };
  }
  if (auth.currentUser?.uid !== params.fromUid) {
    return { ok: false, message: 'يرجى تسجيل الدخول بحساب Google أولاً.' };
  }

  const requestId = `${params.fromUid}_${params.target.numericId}`;
  const reqPath = `friendRequests/${requestId}`;
  const reqRef = ref(rtdb, reqPath);

  let existingData: Record<string, unknown> | null = null;
  try {
    const existingSnap = await get(reqRef);
    existingData = asRecord(existingSnap);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, reqPath);
  }

  if (existingData) {
    if (existingData.status === 'pending') {
      return { ok: false, message: 'تم إرسال طلب صداقة سحابي لهذا اللاعب مسبقاً.' };
    }
    try {
      await remove(reqRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, reqPath);
    }
  }

  try {
    await set(reqRef, {
      fromUid: params.fromUid,
      fromNumericId: params.fromNumericId,
      fromName: clampDisplayName(params.fromName),
      toUid: params.target.ownerUid,
      toNumericId: params.target.numericId,
      toName: clampDisplayName(params.target.name),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ok: true, message: 'تم إرسال طلب الصداقة وحفظه في قاعدة البيانات!' };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, reqPath);
  }
}

export async function respondToCloudFriendRequest(params: {
  ownerUid: string;
  requestId: string;
  fromUid: string;
  fromNumericId: string;
  fromName: string;
  accept: boolean;
}): Promise<boolean> {
  if (
    !isValidBlueprintUid(params.ownerUid) ||
    !isValidBlueprintUid(params.fromUid) ||
    !isValidBlueprintNumericId(params.fromNumericId)
  ) {
    return false;
  }
  if (auth.currentUser?.uid !== params.ownerUid) return false;

  const reqPath = `friendRequests/${params.requestId}`;
  const reqRef = ref(rtdb, reqPath);
  try {
    const snap = await get(reqRef);
    const data = asRecord(snap);
    if (!data) return false;
    if (data.status === 'pending') {
      await update(reqRef, {
        status: params.accept ? 'accepted' : 'declined',
        updatedAt: serverTimestamp(),
      });
    }
    if (params.accept) {
      await saveCloudFriend({
        ownerUid: params.ownerUid,
        friendNumericId: params.fromNumericId,
        friendUid: params.fromUid,
        friendName: params.fromName,
        statusText: 'صديق سحابي',
      });
    } else {
      await remove(reqRef);
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, reqPath);
  }
}

export async function cancelCloudFriendRequest(ownerUid: string, toNumericId: string): Promise<boolean> {
  if (!isValidBlueprintUid(ownerUid) || !isValidBlueprintNumericId(toNumericId)) return false;
  if (auth.currentUser?.uid !== ownerUid) return false;

  const requestId = `${ownerUid}_${toNumericId}`;
  const reqPath = `friendRequests/${requestId}`;
  const reqRef = ref(rtdb, reqPath);
  try {
    const snap = await get(reqRef);
    if (!snap.exists()) return true;
    await remove(reqRef);
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, reqPath);
  }
}

export function subscribeToCloudFriendsData(params: {
  uid: string;
  onFriends: (friends: CloudFriendRecord[]) => void;
  onIncomingRequests: (reqs: CloudIncomingRequestRecord[]) => void;
  onOutgoingRequests: (reqs: CloudOutgoingRequestRecord[]) => void;
  onAcceptedOutgoing: (accepted: CloudOutgoingRequestRecord) => Promise<void> | void;
  onError?: (err: unknown) => void;
}): () => void {
  const { uid } = params;
  if (!isValidBlueprintUid(uid) || auth.currentUser?.uid !== uid) {
    return () => {};
  }

  const processedAcceptedIds = new Set<string>();
  const friendsPath = `users/${uid}/friends`;
  const reqsPath = 'friendRequests';

  const reportListenerError = (error: unknown, path: string) => {
    try {
      handleFirestoreError(error, OperationType.LIST, path);
    } catch (wrapped) {
      params.onError?.(wrapped);
    }
  };

  const unsubFriends = onValue(
    query(ref(rtdb, friendsPath), limitToLast(BLUEPRINT_LIMITS.MAX_FRIENDS_QUERY)),
    (snapshot) => {
      const list: CloudFriendRecord[] = [];
      snapshot.forEach((childSnap) => {
        const d = asRecord(childSnap);
        const fid = d && typeof d.friendNumericId === 'string' ? d.friendNumericId : childSnap.key || '';
        if (!d || !isValidBlueprintNumericId(fid)) return;
        list.push({
          friendNumericId: fid,
          friendUid: typeof d.friendUid === 'string' ? d.friendUid : undefined,
          friendName: clampDisplayName(typeof d.friendName === 'string' ? d.friendName : 'لاعب'),
          statusText: clampStatusText(typeof d.statusText === 'string' ? d.statusText : ''),
          updatedAtMs: timestampToMs(d.updatedAt),
        });
      });
      params.onFriends(list);
    },
    (error) => {
      reportListenerError(error, friendsPath);
    }
  );

  const unsubIncoming = onValue(
    query(
      ref(rtdb, reqsPath),
      orderByChild('toUid'),
      equalTo(uid),
      limitToLast(BLUEPRINT_LIMITS.MAX_FRIENDS_QUERY)
    ),
    (snapshot) => {
      const reqs: CloudIncomingRequestRecord[] = [];
      snapshot.forEach((childSnap) => {
        const d = asRecord(childSnap);
        if (!d || d.status !== 'pending' || !childSnap.key) return;
        if (
          typeof d.fromUid === 'string' &&
          typeof d.fromNumericId === 'string' &&
          isValidBlueprintNumericId(d.fromNumericId)
        ) {
          reqs.push({
            requestId: childSnap.key,
            fromUid: d.fromUid,
            fromNumericId: d.fromNumericId,
            fromName: clampDisplayName(typeof d.fromName === 'string' ? d.fromName : 'لاعب'),
            createdAtMs: timestampToMs(d.createdAt),
          });
        }
      });
      params.onIncomingRequests(reqs);
    },
    (error) => {
      reportListenerError(error, reqsPath);
    }
  );

  const unsubOutgoing = onValue(
    query(
      ref(rtdb, reqsPath),
      orderByChild('fromUid'),
      equalTo(uid),
      limitToLast(BLUEPRINT_LIMITS.MAX_FRIENDS_QUERY)
    ),
    (snapshot) => {
      const pending: CloudOutgoingRequestRecord[] = [];
      snapshot.forEach((childSnap) => {
        const d = asRecord(childSnap);
        if (
          !d ||
          !childSnap.key ||
          typeof d.toUid !== 'string' ||
          typeof d.toNumericId !== 'string' ||
          !isValidBlueprintNumericId(d.toNumericId)
        ) {
          return;
        }
        const status =
          d.status === 'accepted' || d.status === 'declined' || d.status === 'cancelled'
            ? d.status
            : 'pending';
        const rec: CloudOutgoingRequestRecord = {
          requestId: childSnap.key,
          toUid: d.toUid,
          toNumericId: d.toNumericId,
          toName: clampDisplayName(typeof d.toName === 'string' ? d.toName : 'لاعب'),
          status,
          createdAtMs: timestampToMs(d.createdAt),
        };
        if (status === 'pending') {
          pending.push(rec);
        } else if (status === 'accepted' && !processedAcceptedIds.has(childSnap.key)) {
          const reqId = childSnap.key;
          processedAcceptedIds.add(reqId);
          void Promise.resolve(params.onAcceptedOutgoing(rec))
            .then(() => remove(ref(rtdb, `friendRequests/${reqId}`)))
            .catch(() => {
              processedAcceptedIds.delete(reqId);
            });
        }
      });
      params.onOutgoingRequests(pending);
    },
    (error) => {
      reportListenerError(error, reqsPath);
    }
  );

  return () => {
    unsubFriends();
    unsubIncoming();
    unsubOutgoing();
  };
}

function parseCloudLobbyInvite(
  inviteId: string,
  d: Record<string, unknown> | null
): CloudLobbyInviteRecord | null {
  if (
    !d ||
    typeof d.fromUid !== 'string' ||
    !isValidBlueprintUid(d.fromUid) ||
    typeof d.fromNumericId !== 'string' ||
    !isValidBlueprintNumericId(d.fromNumericId) ||
    typeof d.toUid !== 'string' ||
    !isValidBlueprintUid(d.toUid) ||
    typeof d.toNumericId !== 'string' ||
    !isValidBlueprintNumericId(d.toNumericId) ||
    typeof d.offerSdp !== 'string' ||
    d.offerSdp.length < BLUEPRINT_LIMITS.SDP_MIN
  ) {
    return null;
  }
  const mapTheme =
    d.mapTheme === 'cyber' || d.mapTheme === 'sunset' || d.mapTheme === 'orbital'
      ? d.mapTheme
      : 'orbital';
  const arenaLayout =
    d.arenaLayout === 'long' ||
    d.arenaLayout === 'compact' ||
    d.arenaLayout === 'wide' ||
    d.arenaLayout === 'grand' ||
    d.arenaLayout === 'oasis' ||
    d.arenaLayout === 'skydeck'
      ? d.arenaLayout
      : 'classic';
  const matchSize =
    d.matchSize === '1v1' || d.matchSize === '2v2' || d.matchSize === '3v3' || d.matchSize === '4v4'
      ? d.matchSize
      : '2v2';
  const status =
    d.status === 'accepted' || d.status === 'declined' || d.status === 'cancelled'
      ? d.status
      : 'pending';
  return {
    inviteId,
    fromUid: d.fromUid,
    fromNumericId: d.fromNumericId,
    fromName: clampDisplayName(typeof d.fromName === 'string' ? d.fromName : 'لاعب'),
    toUid: d.toUid,
    toNumericId: d.toNumericId,
    toName: clampDisplayName(typeof d.toName === 'string' ? d.toName : 'لاعب'),
    roomName: clampDisplayName(typeof d.roomName === 'string' ? d.roomName : 'لوبي خاص'),
    mapTheme,
    arenaLayout,
    durationSec: d.durationSec === 300 ? 300 : 180,
    matchSize,
    botFill: d.botFill !== false,
    offerSdp: d.offerSdp.slice(0, BLUEPRINT_LIMITS.SDP_MAX),
    answerSdp: typeof d.answerSdp === 'string' ? d.answerSdp.slice(0, BLUEPRINT_LIMITS.SDP_MAX) : '',
    hostIce: Array.isArray(d.hostIce)
      ? d.hostIce.filter((x): x is string => typeof x === 'string').slice(0, BLUEPRINT_LIMITS.ICE_LIST_MAX)
      : [],
    guestIce: Array.isArray(d.guestIce)
      ? d.guestIce.filter((x): x is string => typeof x === 'string').slice(0, BLUEPRINT_LIMITS.ICE_LIST_MAX)
      : [],
    status,
    createdAtMs: timestampToMs(d.createdAt),
  };
}

export async function createCloudLobbyInvite(params: {
  fromUid: string;
  fromNumericId: string;
  fromName: string;
  target: CloudPublicProfile;
  roomName: string;
  mapTheme: 'orbital' | 'cyber' | 'sunset';
  arenaLayout: 'classic' | 'long' | 'compact' | 'wide' | 'grand' | 'oasis' | 'skydeck';
  durationSec: number;
  matchSize: '1v1' | '2v2' | '3v3' | '4v4';
  botFill: boolean;
  offerSdp: string;
  inviteIdPrefix?: 'inv' | 'qm';
}): Promise<string | null> {
  if (
    !isValidBlueprintUid(params.fromUid) ||
    !isValidBlueprintNumericId(params.fromNumericId) ||
    !isValidBlueprintUid(params.target.ownerUid) ||
    !isValidBlueprintNumericId(params.target.numericId) ||
    params.fromUid === params.target.ownerUid
  ) {
    return null;
  }
  if (auth.currentUser?.uid !== params.fromUid) return null;
  const offerSdp = String(params.offerSdp || '').slice(0, BLUEPRINT_LIMITS.SDP_MAX);
  if (offerSdp.length < BLUEPRINT_LIMITS.SDP_MIN) return null;

  const prefix = params.inviteIdPrefix === 'qm' ? 'qm' : 'inv';
  const inviteId = `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const invPath = `lobbyInvites/${inviteId}`;
  try {
    await set(ref(rtdb, invPath), {
      fromUid: params.fromUid,
      fromNumericId: params.fromNumericId,
      fromName: clampDisplayName(params.fromName),
      toUid: params.target.ownerUid,
      toNumericId: params.target.numericId,
      toName: clampDisplayName(params.target.name),
      roomName: clampDisplayName(params.roomName).slice(0, BLUEPRINT_LIMITS.ROOM_NAME_MAX),
      mapTheme: params.mapTheme,
      arenaLayout: params.arenaLayout,
      durationSec: params.durationSec === 300 ? 300 : 180,
      matchSize: params.matchSize,
      botFill: Boolean(params.botFill),
      offerSdp,
      answerSdp: '',
      hostIce: [],
      guestIce: [],
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return inviteId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, invPath);
  }
}

export async function respondToCloudLobbyInvite(params: {
  inviteId: string;
  accept: boolean;
  answerSdp?: string;
}): Promise<boolean> {
  if (!auth.currentUser?.uid || !isValidBlueprintUid(params.inviteId)) return false;
  const invPath = `lobbyInvites/${params.inviteId}`;
  const invRef = ref(rtdb, invPath);
  try {
    const snap = await get(invRef);
    const d = asRecord(snap);
    if (!d) return false;
    if (d.toUid !== auth.currentUser.uid || d.status !== 'pending') return false;
    if (params.accept) {
      const answerSdp = String(params.answerSdp || '').slice(0, BLUEPRINT_LIMITS.SDP_MAX);
      if (answerSdp.length < BLUEPRINT_LIMITS.SDP_MIN) return false;
      await update(invRef, {
        status: 'accepted',
        answerSdp,
        updatedAt: serverTimestamp(),
      });
    } else {
      await update(invRef, {
        status: 'declined',
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, invPath);
  }
}

export async function cancelCloudLobbyInvite(inviteId: string): Promise<void> {
  if (!auth.currentUser?.uid || !isValidBlueprintUid(inviteId)) return;
  const invRef = ref(rtdb, `lobbyInvites/${inviteId}`);
  try {
    const snap = await get(invRef);
    const d = asRecord(snap);
    if (!d) return;
    if (d.fromUid === auth.currentUser.uid && (d.status === 'pending' || d.status === 'accepted')) {
      await update(invRef, {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // ignore cleanup failures
  }
}

const icePushQueues = new Map<string, Promise<void>>();
const cloudRenegSeqCounters = new Map<string, number>();

export async function pushCloudLobbyIce(params: {
  inviteId: string;
  side: 'host' | 'guest';
  candidate: RTCIceCandidateInit;
}): Promise<void> {
  if (!auth.currentUser?.uid || !isValidBlueprintUid(params.inviteId)) return;
  const serialized = serializeIceCandidateStr(params.candidate);
  if (!serialized) return;
  const queueKey = `${params.inviteId}:${params.side}`;
  const prevChain = icePushQueues.get(queueKey) ?? Promise.resolve();

  const runPush = async () => {
    const invPath = `lobbyInvites/${params.inviteId}`;
    const invRef = ref(rtdb, invPath);
    try {
      const snap = await get(invRef);
      const d = asRecord(snap);
      if (!d) return;
      const field = params.side === 'host' ? 'hostIce' : 'guestIce';
      if (params.side === 'host') {
        if (d.fromUid !== auth.currentUser?.uid) return;
        if (d.status !== 'pending' && d.status !== 'accepted') return;
      } else {
        if (d.toUid !== auth.currentUser?.uid || d.status !== 'accepted') return;
      }
      const prev = Array.isArray(d[field])
        ? d[field].filter((x): x is string => typeof x === 'string')
        : [];
      if (prev.includes(serialized)) return;
      let next = [...prev];
      if (next.length >= BLUEPRINT_LIMITS.ICE_LIST_MAX) {
        if (d.status !== 'accepted' && !next.some(isRenegotiationChunkStr)) {
          return;
        }
        // Keep newest ICE and preserve active renegotiation chunks by evicting oldest plain ICE first
        const oldestPlainIdx = next.findIndex((item) => !isRenegotiationChunkStr(item));
        if (oldestPlainIdx >= 0) {
          next.splice(oldestPlainIdx, 1);
        } else {
          next.shift();
        }
      }
      next.push(serialized);
      await update(invRef, {
        [field]: next.slice(-BLUEPRINT_LIMITS.ICE_LIST_MAX),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, invPath);
    }
  };

  const nextChain = prevChain.catch(() => undefined).then(runPush);
  icePushQueues.set(queueKey, nextChain);
  try {
    await nextChain;
  } finally {
    if (icePushQueues.get(queueKey) === nextChain) {
      icePushQueues.delete(queueKey);
    }
  }
}

export async function pushCloudLobbyRenegotiate(params: {
  inviteId: string;
  side: 'host' | 'guest';
  kind: 'offer' | 'answer';
  sdp: string;
}): Promise<boolean> {
  if (!auth.currentUser?.uid || !isValidBlueprintUid(params.inviteId)) return false;
  const queueKey = `${params.inviteId}:${params.side}`;
  const prevChain = icePushQueues.get(queueKey) ?? Promise.resolve();
  let ok = false;

  const runPush = async () => {
    const invPath = `lobbyInvites/${params.inviteId}`;
    const invRef = ref(rtdb, invPath);
    try {
      const snap = await get(invRef);
      const d = asRecord(snap);
      if (!d) return;
      const field = params.side === 'host' ? 'hostIce' : 'guestIce';
      if (params.side === 'host') {
        if (d.fromUid !== auth.currentUser?.uid) return;
        if (d.status !== 'pending' && d.status !== 'accepted') return;
      } else {
        if (d.toUid !== auth.currentUser?.uid || d.status !== 'accepted') return;
      }
      const prev = Array.isArray(d[field])
        ? d[field].filter((x): x is string => typeof x === 'string')
        : [];
      let maxPrevSeq = 0;
      for (const item of prev) {
        const parsed = parseRenegotiationChunkStr(item);
        if (parsed && parsed.seq > maxPrevSeq) {
          maxPrevSeq = parsed.seq;
        }
      }
      const nextSeq = Math.max(
        (cloudRenegSeqCounters.get(queueKey) ?? 0) + 1,
        maxPrevSeq + 1
      );
      cloudRenegSeqCounters.set(queueKey, nextSeq);

      const chunks = encodeRenegotiationChunks(nextSeq, params.side, params.kind, params.sdp);
      if (chunks.length === 0) return;

      // Drop completed older renegotiation chunks first, keeping at most the previous one if room allows
      let next = prev.filter((item) => {
        const parsed = parseRenegotiationChunkStr(item);
        return !parsed || parsed.seq >= nextSeq - 1;
      });
      while (next.length + chunks.length > BLUEPRINT_LIMITS.ICE_LIST_MAX && next.length > 0) {
        const oldChunkIdx = next.findIndex((item) => {
          const parsed = parseRenegotiationChunkStr(item);
          return parsed !== null && parsed.seq < nextSeq;
        });
        if (oldChunkIdx >= 0) {
          next.splice(oldChunkIdx, 1);
          continue;
        }
        const plainIceIdx = next.findIndex((item) => !isRenegotiationChunkStr(item));
        if (plainIceIdx >= 0) {
          next.splice(plainIceIdx, 1);
          continue;
        }
        next.shift();
      }
      next = [...next, ...chunks].slice(-BLUEPRINT_LIMITS.ICE_LIST_MAX);
      await update(invRef, {
        [field]: next,
        updatedAt: serverTimestamp(),
      });
      ok = true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, invPath);
    }
  };

  const nextChain = prevChain.catch(() => undefined).then(runPush);
  icePushQueues.set(queueKey, nextChain);
  try {
    await nextChain;
  } finally {
    if (icePushQueues.get(queueKey) === nextChain) {
      icePushQueues.delete(queueKey);
    }
  }
  return ok;
}

export function subscribeToIncomingCloudLobbyInvites(params: {
  uid: string;
  onInvites: (invites: CloudLobbyInviteRecord[]) => void;
  onError?: (err: unknown) => void;
}): () => void {
  if (!isValidBlueprintUid(params.uid) || auth.currentUser?.uid !== params.uid) {
    return () => {};
  }
  return onValue(
    query(
      ref(rtdb, 'lobbyInvites'),
      orderByChild('toUid'),
      equalTo(params.uid),
      limitToLast(BLUEPRINT_LIMITS.MAX_INVITES_QUERY)
    ),
    (snapshot) => {
      const now = Date.now();
      const list: CloudLobbyInviteRecord[] = [];
      snapshot.forEach((childSnap) => {
        if (!childSnap.key) return;
        const parsed = parseCloudLobbyInvite(childSnap.key, asRecord(childSnap));
        if (!parsed) return;
        if (parsed.status === 'pending' && now - parsed.createdAtMs < 150_000) {
          list.push(parsed);
        }
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      params.onInvites(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'lobbyInvites');
      } catch (wrapped) {
        params.onError?.(wrapped);
      }
    }
  );
}

export function subscribeToCloudLobbyInviteById(params: {
  inviteId: string;
  onUpdate: (invite: CloudLobbyInviteRecord | null) => void;
  onError?: (err: unknown) => void;
}): () => void {
  if (!auth.currentUser?.uid || !isValidBlueprintUid(params.inviteId)) {
    return () => {};
  }
  const invPath = `lobbyInvites/${params.inviteId}`;
  return onValue(
    ref(rtdb, invPath),
    (snap) => {
      if (!snap.exists()) {
        params.onUpdate(null);
        return;
      }
      params.onUpdate(parseCloudLobbyInvite(params.inviteId, asRecord(snap)));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, invPath);
      } catch (wrapped) {
        params.onError?.(wrapped);
      }
    }
  );
}

export interface CloudProgressionSaveRecord {
  payloadJson: string;
  coins: number;
  level: number;
  mmr: number;
  updatedAtMs: number;
}

export interface CloudLeaderboardEntry {
  numericId: string;
  name: string;
  mmr: number;
  wins: number;
  losses: number;
  level: number;
  updatedAtMs: number;
}

export async function saveCloudProgression(params: {
  uid: string;
  payloadJson: string;
  coins: number;
  level: number;
  mmr: number;
}): Promise<boolean> {
  if (!isValidBlueprintUid(params.uid) || auth.currentUser?.uid !== params.uid) return false;
  if (!params.payloadJson || params.payloadJson.length < 2 || params.payloadJson.length > 32000) {
    return false;
  }
  const savePath = `users/${params.uid}/saves/main`;
  try {
    await set(ref(rtdb, savePath), {
      ownerUid: params.uid,
      payloadJson: params.payloadJson,
      coins: Math.max(0, Math.min(100_000_000, Math.round(Number(params.coins) || 0))),
      level: Math.max(1, Math.min(5000, Math.round(Number(params.level) || 1))),
      mmr: Math.max(0, Math.min(5000, Math.round(Number(params.mmr) || 0))),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    console.warn('saveCloudProgression skipped:', savePath, error instanceof Error ? error.message : error);
    return false;
  }
}

export async function loadCloudProgression(uid: string): Promise<CloudProgressionSaveRecord | null> {
  if (!isValidBlueprintUid(uid) || auth.currentUser?.uid !== uid) return null;
  try {
    const snap = await get(ref(rtdb, `users/${uid}/saves/main`));
    const d = asRecord(snap);
    if (!d) return null;
    if (typeof d.payloadJson !== 'string' || d.payloadJson.length < 2) return null;
    return {
      payloadJson: d.payloadJson,
      coins: Math.max(0, Math.round(Number(d.coins) || 0)),
      level: Math.max(1, Math.round(Number(d.level) || 1)),
      mmr: Math.max(0, Math.round(Number(d.mmr) || 400)),
      updatedAtMs: timestampToMs(d.updatedAt),
    };
  } catch {
    return null;
  }
}

export async function syncCloudLeaderboardEntry(params: {
  uid: string;
  numericId: string;
  name: string;
  mmr: number;
  wins: number;
  losses: number;
  level: number;
}): Promise<boolean> {
  if (
    !isValidBlueprintUid(params.uid) ||
    !isValidBlueprintNumericId(params.numericId) ||
    auth.currentUser?.uid !== params.uid
  ) {
    return false;
  }
  try {
    await set(ref(rtdb, `leaderboard/${params.numericId}`), {
      numericId: params.numericId,
      ownerUid: params.uid,
      name: clampDisplayName(params.name),
      mmr: Math.max(0, Math.min(5000, Math.round(Number(params.mmr) || 0))),
      wins: Math.max(0, Math.min(100_000, Math.round(Number(params.wins) || 0))),
      losses: Math.max(0, Math.min(100_000, Math.round(Number(params.losses) || 0))),
      level: Math.max(1, Math.min(5000, Math.round(Number(params.level) || 1))),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}

export async function fetchCloudLeaderboard(maxRows = 25): Promise<CloudLeaderboardEntry[]> {
  if (!auth.currentUser?.uid) return [];
  const cap = Math.max(1, Math.min(30, Math.round(maxRows)));
  try {
    const snap = await get(query(ref(rtdb, 'leaderboard'), orderByChild('mmr'), limitToLast(cap)));
    const rows: CloudLeaderboardEntry[] = [];
    snap.forEach((childSnap) => {
      const d = asRecord(childSnap);
      if (!d) return;
      const numericId = typeof d.numericId === 'string' ? d.numericId : childSnap.key || '';
      if (!isValidBlueprintNumericId(numericId)) return;
      rows.push({
        numericId,
        name: clampDisplayName(typeof d.name === 'string' ? d.name : 'لاعب'),
        mmr: Math.max(0, Math.round(Number(d.mmr) || 0)),
        wins: Math.max(0, Math.round(Number(d.wins) || 0)),
        losses: Math.max(0, Math.round(Number(d.losses) || 0)),
        level: Math.max(1, Math.round(Number(d.level) || 1)),
        updatedAtMs: timestampToMs(d.updatedAt),
      });
    });
    return rows.reverse();
  } catch {
    return [];
  }
}

export const CURRENT_APP_VERSION = '1.1';

export interface ForceUpdateConfig {
  required: boolean;
  latestVersion: string;
  updateUrl: string;
}

function sanitizeExternalUpdateUrl(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  if (!s) return OFFICIAL_HOSTED_WEB_URL;
  if (/^(javascript|data|vbscript):/i.test(s)) return OFFICIAL_HOSTED_WEB_URL;
  if (/^(https?:\/\/|market:\/\/)/i.test(s)) return s;
  return `https://${s}`;
}

function parseAppConfigSnapshot(latestVal: unknown, urlVal: unknown): ForceUpdateConfig {
  if (latestVal === null || latestVal === undefined) {
    return { required: false, latestVersion: CURRENT_APP_VERSION, updateUrl: '' };
  }
  const latestStr =
    typeof latestVal === 'number' && Number.isFinite(latestVal)
      ? Number.isInteger(latestVal)
        ? `${latestVal}.0`
        : String(latestVal)
      : typeof latestVal === 'string'
        ? latestVal.trim()
        : '';
  if (!latestStr) {
    return { required: false, latestVersion: CURRENT_APP_VERSION, updateUrl: '' };
  }
  return {
    required: latestStr !== CURRENT_APP_VERSION,
    latestVersion: latestStr,
    updateUrl: sanitizeExternalUpdateUrl(urlVal),
  };
}

export async function checkAppForceUpdateOnce(timeoutMs = 3800): Promise<ForceUpdateConfig> {
  const fallback: ForceUpdateConfig = {
    required: false,
    latestVersion: CURRENT_APP_VERSION,
    updateUrl: '',
  };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return fallback;
  }
  try {
    const readPromise = Promise.all([
      get(ref(rtdb, 'appConfig/latestVersion')),
      get(ref(rtdb, 'appConfig/updateUrl')),
    ]).then(([verSnap, urlSnap]) => parseAppConfigSnapshot(verSnap.val(), urlSnap.val()));

    const timeoutPromise = new Promise<ForceUpdateConfig>((resolve) => {
      window.setTimeout(() => resolve(fallback), timeoutMs);
    });

    return await Promise.race([readPromise, timeoutPromise]);
  } catch {
    return fallback;
  }
}

export function subscribeAppForceUpdate(
  onUpdate: (cfg: ForceUpdateConfig) => void
): () => void {
  try {
    const appConfigRef = ref(rtdb, 'appConfig');
    return onValue(
      appConfigRef,
      (snap) => {
        const val = snap.val() as Record<string, unknown> | null;
        if (!val || typeof val !== 'object') {
          onUpdate({ required: false, latestVersion: CURRENT_APP_VERSION, updateUrl: '' });
          return;
        }
        onUpdate(parseAppConfigSnapshot(val.latestVersion, val.updateUrl));
      },
      () => {
        // Ignore read error when offline or unconfigured
      }
    );
  } catch {
    return () => undefined;
  }
}

// ==================== Cloud Quick Match Queue (RTDB + PublicProfiles Fallback) ====================

export interface CloudQuickMatchTicket {
  ticketKey: string;
  uid: string;
  numericId: string;
  name: string;
  matchSize: '1v1' | '2v2' | '3v3' | '4v4';
  ranked: boolean;
  mmr: number;
  updatedAtMs: number;
}

const QM_STATUS_PREFIX = '__QM__|';
const QM_STALE_MS = 45_000;

function parseMatchSizeSafe(raw: unknown): '1v1' | '2v2' | '3v3' | '4v4' {
  if (raw === '2v2' || raw === '3v3' || raw === '4v4') return raw;
  return '1v1';
}

function encodeQuickMatchStatusTag(params: {
  matchSize: '1v1' | '2v2' | '3v3' | '4v4';
  ranked: boolean;
  mmr: number;
  sessionNonce: string;
}): string {
  const cleanMmr = Math.max(0, Math.min(9999, Math.round(params.mmr || 450)));
  const cleanNonce = params.sessionNonce.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8);
  return `${QM_STATUS_PREFIX}${params.matchSize}|${params.ranked ? 'R' : 'C'}|${cleanMmr}|${cleanNonce}`;
}

function parseQuickMatchStatusTag(statusText: unknown): {
  matchSize: '1v1' | '2v2' | '3v3' | '4v4';
  ranked: boolean;
  mmr: number;
  sessionNonce: string;
} | null {
  if (typeof statusText !== 'string' || !statusText.startsWith(QM_STATUS_PREFIX)) return null;
  const parts = statusText.slice(QM_STATUS_PREFIX.length).split('|');
  if (parts.length < 3) return null;
  return {
    matchSize: parseMatchSizeSafe(parts[0]),
    ranked: parts[1] === 'R',
    mmr: Math.max(0, Math.round(Number(parts[2]) || 450)),
    sessionNonce: parts[3] || '',
  };
}

export async function joinCloudMatchmakingQueue(params: {
  ticketKey: string;
  uid: string;
  numericId: string;
  name: string;
  matchSize: '1v1' | '2v2' | '3v3' | '4v4';
  ranked: boolean;
  mmr: number;
  sessionNonce: string;
}): Promise<'queue' | 'fallback' | 'error'> {
  if (!auth.currentUser?.uid || auth.currentUser.uid !== params.uid || !isValidBlueprintUid(params.ticketKey)) {
    return 'error';
  }
  const cleanName = clampDisplayName(params.name);
  const cleanMmr = Math.max(0, Math.min(9999, Math.round(params.mmr || 450)));
  const queueRef = ref(rtdb, `matchmakingQueue/${params.ticketKey}`);
  try {
    try {
      await onDisconnect(queueRef).remove();
    } catch {
      // ignore if onDisconnect unsupported
    }
    await set(queueRef, {
      ticketKey: params.ticketKey,
      uid: params.uid,
      numericId: params.numericId,
      name: cleanName,
      matchSize: params.matchSize,
      ranked: Boolean(params.ranked),
      mmr: cleanMmr,
      sessionNonce: params.sessionNonce.slice(0, 12),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return 'queue';
  } catch {
    // Fallback cleanly onto publicProfiles/{numericId} statusText if RTDB rules restrict matchmakingQueue
    if (!isValidBlueprintNumericId(params.numericId)) return 'error';
    try {
      const cardRef = ref(rtdb, `publicProfiles/${params.numericId}`);
      await update(cardRef, {
        name: cleanName,
        statusText: encodeQuickMatchStatusTag({
          matchSize: params.matchSize,
          ranked: params.ranked,
          mmr: cleanMmr,
          sessionNonce: params.sessionNonce,
        }),
        online: true,
        updatedAt: serverTimestamp(),
      });
      return 'fallback';
    } catch {
      return 'error';
    }
  }
}

export async function heartbeatCloudMatchmakingQueue(params: {
  mode: 'queue' | 'fallback';
  ticketKey: string;
  uid: string;
  numericId: string;
}): Promise<void> {
  if (!auth.currentUser?.uid || auth.currentUser.uid !== params.uid) return;
  try {
    if (params.mode === 'queue') {
      await update(ref(rtdb, `matchmakingQueue/${params.ticketKey}`), {
        updatedAt: serverTimestamp(),
      });
    } else if (isValidBlueprintNumericId(params.numericId)) {
      await update(ref(rtdb, `publicProfiles/${params.numericId}`), {
        online: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // ignore transient heartbeat failure
  }
}

export async function leaveCloudMatchmakingQueue(params: {
  ticketKey: string;
  uid: string;
  numericId: string;
}): Promise<void> {
  if (!auth.currentUser?.uid || auth.currentUser.uid !== params.uid) return;
  try {
    const queueRef = ref(rtdb, `matchmakingQueue/${params.ticketKey}`);
    try {
      await onDisconnect(queueRef).cancel();
    } catch {
      // ignore
    }
    await remove(queueRef).catch(() => {});
  } catch {
    // ignore
  }
  if (isValidBlueprintNumericId(params.numericId)) {
    try {
      const cardRef = ref(rtdb, `publicProfiles/${params.numericId}`);
      const snap = await get(cardRef);
      const prev = asRecord(snap);
      if (
        prev &&
        prev.ownerUid === params.uid &&
        typeof prev.statusText === 'string' &&
        prev.statusText.startsWith(QM_STATUS_PREFIX)
      ) {
        await update(cardRef, {
          statusText: 'متصل بالملعب',
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // ignore cleanup failures
    }
  }
}

export function subscribeCloudMatchmakingPeers(params: {
  mode: 'queue' | 'fallback';
  myTicketKey: string;
  myUid: string;
  matchSize: '1v1' | '2v2' | '3v3' | '4v4';
  ranked: boolean;
  onPeers: (peers: CloudQuickMatchTicket[]) => void;
}): () => void {
  if (!auth.currentUser?.uid || auth.currentUser.uid !== params.myUid) {
    return () => undefined;
  }

  if (params.mode === 'queue') {
    const queueQ = query(ref(rtdb, 'matchmakingQueue'), limitToLast(60));
    return onValue(
      queueQ,
      (snap) => {
        const now = Date.now();
        const peers: CloudQuickMatchTicket[] = [];
        snap.forEach((childSnap) => {
          const d = asRecord(childSnap);
          if (!d) return;
          const tKey = typeof d.ticketKey === 'string' ? d.ticketKey : childSnap.key || '';
          const uid = typeof d.uid === 'string' ? d.uid : '';
          const numericId = typeof d.numericId === 'string' ? d.numericId : '';
          if (!tKey || tKey === params.myTicketKey || uid === params.myUid) return;
          if (!isValidBlueprintUid(uid) || !isValidBlueprintNumericId(numericId)) return;
          const updatedAtMs = timestampToMs(d.updatedAt);
          if (updatedAtMs > 0 && now - updatedAtMs > QM_STALE_MS) return;
          const mSize = parseMatchSizeSafe(d.matchSize);
          const isRanked = d.ranked === true;
          if (mSize !== params.matchSize || isRanked !== params.ranked) return;
          peers.push({
            ticketKey: tKey,
            uid,
            numericId,
            name: clampDisplayName(typeof d.name === 'string' ? d.name : 'لاعب'),
            matchSize: mSize,
            ranked: isRanked,
            mmr: Math.max(0, Math.round(Number(d.mmr) || 450)),
            updatedAtMs,
          });
        });
        peers.sort((a, b) => a.ticketKey.localeCompare(b.ticketKey));
        params.onPeers(peers);
      },
      () => {
        // Ignore read error
      }
    );
  }

  // Fallback polling over publicProfiles when /matchmakingQueue is restricted by rules
  let stopped = false;
  const pollFallback = async () => {
    if (stopped || !auth.currentUser?.uid) return;
    try {
      const snap = await get(
        query(ref(rtdb, 'publicProfiles'), orderByChild('online'), equalTo(true), limitToLast(60))
      );
      if (stopped) return;
      const now = Date.now();
      const peers: CloudQuickMatchTicket[] = [];
      snap.forEach((childSnap) => {
        const d = asRecord(childSnap);
        if (!d) return;
        const uid = typeof d.ownerUid === 'string' ? d.ownerUid : '';
        const numericId = typeof d.numericId === 'string' ? d.numericId : childSnap.key || '';
        if (!uid || uid === params.myUid) return;
        if (!isValidBlueprintUid(uid) || !isValidBlueprintNumericId(numericId)) return;
        const updatedAtMs = timestampToMs(d.updatedAt);
        if (updatedAtMs > 0 && now - updatedAtMs > QM_STALE_MS) return;
        const parsedTag = parseQuickMatchStatusTag(d.statusText);
        if (!parsedTag) return;
        if (parsedTag.matchSize !== params.matchSize || parsedTag.ranked !== params.ranked) return;
        peers.push({
          ticketKey: `${uid}_${parsedTag.sessionNonce || numericId}`,
          uid,
          numericId,
          name: clampDisplayName(typeof d.name === 'string' ? d.name : 'لاعب'),
          matchSize: parsedTag.matchSize,
          ranked: parsedTag.ranked,
          mmr: parsedTag.mmr,
          updatedAtMs,
        });
      });
      peers.sort((a, b) => a.ticketKey.localeCompare(b.ticketKey));
      params.onPeers(peers);
    } catch {
      // ignore transient poll errors
    }
  };

  void pollFallback();
  const intervalId = window.setInterval(() => {
    void pollFallback();
  }, 1400);
  return () => {
    stopped = true;
    window.clearInterval(intervalId);
  };
}

