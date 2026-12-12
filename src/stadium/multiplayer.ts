import { buildWsUrl, resolveGameServerBaseUrl } from './serverEndpoint';
import {
  ArenaLayoutId,
  ArenaThemeId,
  CarCustomization,
  LanRoomInfo,
  LanSlotInfo,
  LanTeamChoice,
  LobbyMemberInfo,
  MatchPhase,
  MatchSizeId,
  MatchStats,
  RoomFriendSignal,
  SlotIndex,
} from './types';

export interface NetGuestInput {
  slotIndex?: SlotIndex;
  throttle: number;
  steer: number;
  dodgePitch?: number;
  jumpHeld: boolean;
  jumpSeq: number;
  boost: boolean;
  drift: boolean;
  rollLeft: boolean;
  rollRight: boolean;
  seq: number;
  ping?: number;
}

export interface NetCarPacked {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  rw: number;
  fx: number;
  fy: number;
  fz: number;
  fw: number;
  vx: number;
  vy: number;
  vz: number;
  speed: number;
  boost: number;
  steer: number;
  demo: boolean;
  respSec: number;
  boosting: boolean;
  airborne: boolean;
  flipping: boolean;
}

export interface NetBallPacked {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  visible: boolean;
  touch?: 'blue' | 'orange' | null;
}

export interface NetMatchPacked {
  phase: MatchPhase;
  rem: number;
  ot: number;
  blue: number;
  orange: number;
  zero: boolean;
  otBanner: boolean;
  winner: 'blue' | 'orange' | null;
  kickoff: 3 | 2 | 1 | 'go' | null;
  replay: boolean;
  replayTeam: 'blue' | 'orange' | null;
  replayScorerSlot?: SlotIndex;
  replayExplosionSlot?: SlotIndex;
  replayAssisterSlot?: SlotIndex | null;
  replayScorerName?: string;
  replayAssisterName?: string;
  replayExplosion?: string;
  replaySkyText?: string;
  replayProg: number;
  replayTime?: number;
  replayGoalSec?: number;
  replayTouchSec?: number;
  replayAngle: 'scorer' | 'broadcast' | 'goalpost';
  replaySlow: boolean;
  goalBanner: 'blue' | 'orange' | null;
  paused?: boolean;
}

export interface NetStateSnapshot {
  seq: number;
  t?: number;
  acks?: number[];
  cars: Array<NetCarPacked | null>; // up to 8 slots [Blue 0..3, Orange 4..7]
  ball: NetBallPacked;
  match: NetMatchPacked;
  stats: MatchStats;
  pads: number[]; // availability per pad (1=active, 0=cooling)
}

export interface NetEventMsg {
  kind: 'goal' | 'demo' | 'impact' | 'wall' | 'pickup' | 'jumpflip' | 'event' | 'clock' | 'cheer';
  eventKind?: 'shot' | 'save' | 'demo';
  playerName?: string;
  isEpicSave?: boolean;
  team?: 'blue' | 'orange';
  val?: number;
  flag?: boolean;
  label?: string;
  scorerSlot?: number;
  assisterSlot?: number | null;
  assisterName?: string;
  explosion?: string;
  skyText?: string;
  x?: number;
  y?: number;
  z?: number;
}

export interface LanClientCallbacks {
  onStatusChange?: (
    connected: boolean,
    lanUrls: string[],
    pingMs: number,
    endpointLabel: string,
    clientId?: string
  ) => void;
  onRoomsList?: (rooms: LanRoomInfo[]) => void;
  onRoomCreated?: (room: LanRoomInfo, lanUrls: string[]) => void;
  onRoomJoined?: (room: LanRoomInfo, hostCustom: CarCustomization) => void;
  onGuestJoined?: (guestName: string, guestCustom: CarCustomization, room: LanRoomInfo) => void;
  onGuestLeft?: (name: string) => void;
  onRoomClosed?: (reason: string) => void;
  onRoomError?: (error: string) => void;
  onMatchStarted?: (
    room: LanRoomInfo,
    myClientId: string,
    mySlot: SlotIndex | null
  ) => void;
  onTeamAssigned?: (mySlot: SlotIndex | null, slots: LanSlotInfo[], room: LanRoomInfo) => void;
  onRosterUpdated?: (room: LanRoomInfo, slots: LanSlotInfo[], notice?: string) => void;
  onReturnedToLobby?: (room: LanRoomInfo, forceReturn: boolean) => void;
  onQuickChat?: (msg: {
    id: number;
    senderName: string;
    team: 'blue' | 'orange' | 'spectate';
    text: string;
  }) => void;
  onRematchStatus?: (readyIds: string[], totalHumans: number) => void;
  onLobbyPartnerChange?: (partner: { name: string; custom: CarCustomization } | null) => void;
  onLobbyMembersChange?: (members: LobbyMemberInfo[]) => void;
  onRoomFriendSignal?: (signal: RoomFriendSignal) => void;
  onGuestInput?: (input: NetGuestInput) => void;
  onStateSync?: (snap: NetStateSnapshot) => void;
  onMatchEvent?: (evt: NetEventMsg) => void;
  onQuickMatchStatus?: (st: {
    queued: boolean;
    queueSize: number;
    matchSize: MatchSizeId;
    ranked: boolean;
    elapsedSec?: number;
    windowMmr?: number;
    neededPlayers?: number;
    timedOut?: boolean;
  }) => void;
  onQuickMatchFound?: (info: {
    code: string;
    matchId?: string;
    ranked: boolean;
    matchSize: MatchSizeId;
    role: 'host' | 'guest';
    opponentName?: string;
    opponentMmr?: number;
  }) => void;
}

export type P2PMode = 'none' | 'host' | 'guest';

export function normalizeRoomKey(raw: string): string {
  return String(raw || '')
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 8);
}

function getOrCreateClientToken(): string {
  try {
    if (typeof sessionStorage !== 'undefined') {
      const existing = sessionStorage.getItem('ca_lan_session_token');
      if (existing && existing.length >= 6) return existing;
      const fresh = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      sessionStorage.setItem('ca_lan_session_token', fresh);
      return fresh;
    }
  } catch {
    // Ignore storage errors
  }
  return Math.random().toString(36).slice(2, 12);
}

// ---------- Embedded Offline P2P Room Helpers ----------

const DEFAULT_SLOT_CUSTOMS: ReadonlyArray<CarCustomization> = [
  { model: 'octane', bodyColor: '#0b57c4', accentColor: '#38bdf8', boostColor: 'fire', wheelFinish: 'alloy' },
  { model: 'fennec', bodyColor: '#0284c7', accentColor: '#4ade80', boostColor: 'blue', wheelFinish: 'alloy' },
  { model: 'breakout', bodyColor: '#1d4ed8', accentColor: '#60a5fa', boostColor: 'blue', wheelFinish: 'carbon' },
  { model: 'cyclone', bodyColor: '#0369a1', accentColor: '#22d3ee', boostColor: 'emerald', wheelFinish: 'alloy' },
  { model: 'octane', bodyColor: '#ea580c', accentColor: '#fbbf24', boostColor: 'fire', wheelFinish: 'alloy' },
  { model: 'dominus', bodyColor: '#dc2626', accentColor: '#fbbf24', boostColor: 'fire', wheelFinish: 'gold' },
  { model: 'takumi', bodyColor: '#c2410c', accentColor: '#fde047', boostColor: 'fire', wheelFinish: 'alloy' },
  { model: 'veneno', bodyColor: '#b91c1c', accentColor: '#fb923c', boostColor: 'purple', wheelFinish: 'gold' },
];

const DEFAULT_BOT_NAMES = [
  'روبوت أزرق 1',
  'روبوت أزرق 2',
  'روبوت أزرق 3',
  'روبوت أزرق 4',
  'روبوت برتقالي 1',
  'روبوت برتقالي 2',
  'روبوت برتقالي 3',
  'روبوت برتقالي 4',
] as const;

function getTeamCap(size: MatchSizeId): number {
  if (size === '4v4') return 4;
  if (size === '3v3') return 3;
  if (size === '2v2') return 2;
  return 1;
}

function makeBotSlot(slotIndex: SlotIndex): LanSlotInfo {
  return {
    slotIndex,
    team: slotIndex < 4 ? 'blue' : 'orange',
    playerId: null,
    playerName: DEFAULT_BOT_NAMES[slotIndex],
    isBot: true,
    isHost: false,
    custom: { ...DEFAULT_SLOT_CUSTOMS[slotIndex] },
  };
}

function createInitialSlots(): LanSlotInfo[] {
  return [
    makeBotSlot(0),
    makeBotSlot(1),
    makeBotSlot(2),
    makeBotSlot(3),
    makeBotSlot(4),
    makeBotSlot(5),
    makeBotSlot(6),
    makeBotSlot(7),
  ];
}

// ---------- Ultra-Compact WebRTC Signal Encoding / Decoding for Copy/Paste ----------

type CompactSdpTuple = [
  string, // 0: ice-ufrag
  string, // 1: ice-pwd
  string, // 2: sha-256 fingerprint raw bytes in base64url
  0 | 1 | 2, // 3: setup (0=actpass, 1=active, 2=passive)
  string, // 4: mid (empty => '0')
  number, // 5: sctp-port (0 => 5000)
  string[], // 6: compact candidate lines
];

interface P2PSignalPayload {
  t: 'o' | 'a';
  s?: string;
  sd?: CompactSdpTuple;
  p?: string;
  c?: string;
  n?: string;
  h?: string;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64url: string): Uint8Array {
  let b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4 !== 0) b64 += '=';
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function sanitizeSignalInput(raw: string): string {
  return String(raw || '')
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\s]/g, '')
    .trim();
}

function hexFingerprintToB64Url(hexPairs: string): string | null {
  const cleanHex = hexPairs.replace(/[^0-9a-fA-F]/g, '');
  if (cleanHex.length !== 64) return null;
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    bytes[i] = parseInt(cleanHex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytesToBase64Url(bytes);
}

function b64UrlToHexFingerprint(b64url: string): string {
  const bytes = base64UrlToBytes(b64url);
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i++) {
    parts.push(bytes[i].toString(16).padStart(2, '0').toUpperCase());
  }
  return parts.join(':');
}

function extractCompactSdp(sdp: string): CompactSdpTuple | null {
  const lines = sdp.split(/\r?\n/);
  let ufrag = '';
  let pwd = '';
  let fpB64 = '';
  let setupCode: 0 | 1 | 2 = 0;
  let mid = '';
  let sctpPort = 0;
  const cands: string[] = [];
  const seenCand = new Set<string>();

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('a=ice-ufrag:')) {
      ufrag = line.slice('a=ice-ufrag:'.length).trim();
    } else if (line.startsWith('a=ice-pwd:')) {
      pwd = line.slice('a=ice-pwd:'.length).trim();
    } else if (line.startsWith('a=fingerprint:sha-256 ')) {
      const hex = line.slice('a=fingerprint:sha-256 '.length).trim();
      fpB64 = hexFingerprintToB64Url(hex) || '';
    } else if (line.startsWith('a=setup:')) {
      const sVal = line.slice('a=setup:'.length).trim().toLowerCase();
      setupCode = sVal === 'active' ? 1 : sVal === 'passive' ? 2 : 0;
    } else if (line.startsWith('a=mid:')) {
      const mVal = line.slice('a=mid:'.length).trim();
      mid = mVal === '0' ? '' : mVal;
    } else if (line.startsWith('a=sctp-port:')) {
      const port = parseInt(line.slice('a=sctp-port:'.length).trim(), 10);
      sctpPort = Number.isFinite(port) && port !== 5000 ? port : 0;
    } else if (line.startsWith('a=candidate:')) {
      const parts = line.slice('a=candidate:'.length).trim().split(/\s+/);
      if (parts.length < 8) continue;
      const [foundation, comp, proto, prio, ip, port, typLit, typVal] = parts;
      if (typLit !== 'typ') continue;
      let tcpType = '';
      const tcpIdx = parts.indexOf('tcptype');
      if (tcpIdx !== -1 && parts[tcpIdx + 1]) {
        tcpType = parts[tcpIdx + 1];
      }
      let raddr = '';
      let rport = '';
      if (typVal !== 'host') {
        const raddrIdx = parts.indexOf('raddr');
        const rportIdx = parts.indexOf('rport');
        if (raddrIdx !== -1 && parts[raddrIdx + 1]) raddr = parts[raddrIdx + 1];
        if (rportIdx !== -1 && parts[rportIdx + 1]) rport = parts[rportIdx + 1];
      }
      const key = `${proto.toLowerCase()}|${ip}|${port}|${typVal}|${tcpType}`;
      if (seenCand.has(key)) continue;
      seenCand.add(key);
      const compactCand =
        raddr && rport
          ? `${foundation}|${comp}|${proto.toLowerCase()}|${prio}|${ip}|${port}|${typVal}|${tcpType}|${raddr}|${rport}`
          : `${foundation}|${comp}|${proto.toLowerCase()}|${prio}|${ip}|${port}|${typVal}${tcpType ? `|${tcpType}` : ''}`;
      cands.push(compactCand);
    }
  }

  if (!ufrag || !pwd || !fpB64) return null;

  // Prefer real IPv4 host and srflx candidates over .local mDNS and IPv6
  // so generated QR codes connect reliably across hotspot/Wi-Fi and keep low density
  const udpCands = cands.filter((c) => c.split('|')[2] === 'udp');
  const pool = udpCands.length > 0 ? udpCands : cands;
  const candRank = (candStr: string): number => {
    const p = candStr.split('|');
    const ip = p[4] || '';
    const typ = p[6] || '';
    const isV4 = /^\d+\.\d+\.\d+\.\d+$/.test(ip);
    const isMdns = /\.local$/i.test(ip);
    if (isV4 && typ === 'host' && !isMdns) return 0;
    if (isV4 && typ === 'srflx') return 1;
    if (isV4 && !isMdns) return 2;
    if (isMdns) return 3;
    return 4;
  };
  pool.sort((a, b) => candRank(a) - candRank(b));

  return [ufrag, pwd, fpB64, setupCode, mid, sctpPort, pool.slice(0, 8)];
}

function rebuildCompactSdp(tuple: CompactSdpTuple): string {
  const [ufrag, pwd, fpB64, setupCode, midRaw, sctpPortRaw, cands] = tuple;
  const setupStr = setupCode === 1 ? 'active' : setupCode === 2 ? 'passive' : 'actpass';
  const mid = midRaw || '0';
  const sctpPort = sctpPortRaw > 0 ? sctpPortRaw : 5000;
  const fpHex = b64UrlToHexFingerprint(fpB64);

  let primaryIp = '0.0.0.0';
  for (const c of cands) {
    const ip = c.split('|')[4] || '';
    if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) {
      primaryIp = ip;
      break;
    }
  }

  const out: string[] = [
    'v=0',
    'o=- 0 2 IN IP4 127.0.0.1',
    's=-',
    't=0 0',
    `a=group:BUNDLE ${mid}`,
    'a=msid-semantic: WMS',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
    `c=IN IP4 ${primaryIp}`,
    `a=ice-ufrag:${ufrag}`,
    `a=ice-pwd:${pwd}`,
    'a=ice-options:trickle',
    `a=fingerprint:sha-256 ${fpHex}`,
    `a=setup:${setupStr}`,
    `a=mid:${mid}`,
    `a=sctp-port:${sctpPort}`,
    'a=max-message-size:262144',
  ];

  for (const c of cands) {
    const [foundation, comp, proto, prio, ip, port, typVal, tcpType, raddr, rport] = c.split('|');
    if (!foundation || !ip || !port) continue;
    let line = `a=candidate:${foundation} ${comp} ${proto} ${prio} ${ip} ${port} typ ${typVal}`;
    if (typVal && typVal !== 'host') {
      line += ` raddr ${raddr || '0.0.0.0'} rport ${rport || '0'}`;
    }
    if (tcpType) line += ` tcptype ${tcpType}`;
    line += ' generation 0';
    out.push(line);
  }
  out.push('a=end-of-candidates');
  return `${out.join('\r\n')}\r\n`;
}

// Pure-JS lightweight LZ77 fallback compression for environments without CompressionStream
function lzCompressBytes(input: Uint8Array): Uint8Array {
  const out: number[] = [];
  let i = 0;
  while (i < input.length) {
    let bestLen = 0;
    let bestDist = 0;
    const minPos = Math.max(0, i - 255);
    const maxLen = Math.min(63, input.length - i);
    for (let j = i - 1; j >= minPos; j--) {
      if (input[j] !== input[i]) continue;
      let l = 1;
      while (l < maxLen && input[j + l] === input[i + l]) l++;
      if (l >= 4 && l > bestLen) {
        bestLen = l;
        bestDist = i - j;
        if (bestLen === 63) break;
      }
    }
    if (bestLen >= 4) {
      out.push(0x80 | bestLen, bestDist);
      i += bestLen;
    } else {
      let litStart = i;
      while (i < input.length && i - litStart < 127) {
        if (i + 4 <= input.length) {
          let hasMatch = false;
          const mMin = Math.max(0, i - 255);
          for (let j = i - 1; j >= mMin; j--) {
            if (
              input[j] === input[i] &&
              input[j + 1] === input[i + 1] &&
              input[j + 2] === input[i + 2] &&
              input[j + 3] === input[i + 3]
            ) {
              hasMatch = true;
              break;
            }
          }
          if (hasMatch && i > litStart) break;
        }
        i++;
      }
      const litLen = i - litStart;
      out.push(litLen);
      for (let k = litStart; k < i; k++) out.push(input[k]);
    }
  }
  return new Uint8Array(out);
}

function lzDecompressBytes(input: Uint8Array): Uint8Array {
  const out: number[] = [];
  let i = 0;
  while (i < input.length) {
    const tag = input[i++];
    if ((tag & 0x80) !== 0) {
      const len = tag & 0x7f;
      const dist = input[i++] || 0;
      const start = out.length - dist;
      for (let k = 0; k < len; k++) {
        out.push(out[start + k] ?? 0);
      }
    } else {
      const litLen = tag;
      for (let k = 0; k < litLen && i < input.length; k++) {
        out.push(input[i++]);
      }
    }
  }
  return new Uint8Array(out);
}

async function deflateWithTimeout(bytes: Uint8Array, timeoutMs = 350): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  let timer: number | undefined;
  try {
    const cs = new CompressionStream('deflate-raw');
    const readPromise = new Response(cs.readable).arrayBuffer();
    const writer = cs.writable.getWriter();
    const writePromise = writer.write(bytes as BufferSource).then(() => writer.close());
    const work = Promise.all([readPromise, writePromise]).then(([buf]) => new Uint8Array(buf));
    const timeout = new Promise<null>((resolve) => {
      timer = window.setTimeout(() => resolve(null), timeoutMs);
    });
    return await Promise.race([work, timeout]);
  } catch {
    return null;
  } finally {
    if (timer !== undefined) window.clearTimeout(timer);
  }
}

async function inflateWithTimeout(bytes: Uint8Array, timeoutMs = 500): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  let timer: number | undefined;
  try {
    const ds = new DecompressionStream('deflate-raw');
    const readPromise = new Response(ds.readable).arrayBuffer();
    const writer = ds.writable.getWriter();
    const writePromise = writer.write(bytes as BufferSource).then(() => writer.close());
    const work = Promise.all([readPromise, writePromise]).then(([buf]) => new Uint8Array(buf));
    const timeout = new Promise<null>((resolve) => {
      timer = window.setTimeout(() => resolve(null), timeoutMs);
    });
    return await Promise.race([work, timeout]);
  } catch {
    return null;
  } finally {
    if (timer !== undefined) window.clearTimeout(timer);
  }
}

async function encodeP2PToken(payload: P2PSignalPayload): Promise<string> {
  let finalPayload: P2PSignalPayload = payload;
  let isCompact = false;
  if (payload.s && !payload.sd) {
    const compact = extractCompactSdp(payload.s);
    if (compact) {
      finalPayload = {
        t: payload.t,
        sd: compact,
        ...(payload.p ? { p: payload.p } : {}),
        ...(payload.c ? { c: payload.c } : {}),
        ...(payload.n ? { n: payload.n } : {}),
        ...(payload.h ? { h: payload.h } : {}),
      };
      isCompact = true;
    }
  }

  const jsonBytes = new TextEncoder().encode(JSON.stringify(finalPayload));
  if (isCompact) {
    const shortTag = payload.t === 'o' ? 'O' : 'A';
    const deflated = await deflateWithTimeout(jsonBytes, 350);
    const lzBytes = lzCompressBytes(jsonBytes);
    if (deflated && deflated.length <= lzBytes.length) {
      return `${shortTag}3:${bytesToBase64Url(deflated)}`;
    }
    if (lzBytes.length < jsonBytes.length) {
      return `${shortTag}4:${bytesToBase64Url(lzBytes)}`;
    }
    return `${shortTag}1:${bytesToBase64Url(jsonBytes)}`;
  }

  const typeTag = payload.t === 'o' ? 'P2PO' : 'P2PA';
  const deflated = await deflateWithTimeout(jsonBytes, 350);
  if (deflated && deflated.length < jsonBytes.length) {
    return `${typeTag}2:${bytesToBase64Url(deflated)}`;
  }
  return `${typeTag}1:${bytesToBase64Url(jsonBytes)}`;
}

async function decodeP2PToken(raw: string): Promise<P2PSignalPayload & { s: string }> {
  const cleaned = sanitizeSignalInput(raw);
  const compactMatch = /^([OA])([134]):([A-Za-z0-9\-_]+)$/.exec(cleaned);
  const legacyMatch = /^(P2PO|P2PA)([12]):([A-Za-z0-9\-_]+)$/.exec(cleaned);
  if (!compactMatch && !legacyMatch) {
    throw new Error('صيغة الكود غير صالحة — تأكد من لصق الكود كاملاً بدون نقص');
  }

  let expectedType: 'o' | 'a' = 'o';
  let jsonText = '';

  if (compactMatch) {
    expectedType = compactMatch[1] === 'O' ? 'o' : 'a';
    const ver = compactMatch[2];
    const rawBytes = base64UrlToBytes(compactMatch[3]);
    if (ver === '3') {
      const inflated = await inflateWithTimeout(rawBytes, 500);
      if (!inflated) {
        throw new Error('المتصفح لا يدعم فك ضغط هذا الكود');
      }
      jsonText = new TextDecoder().decode(inflated);
    } else if (ver === '4') {
      jsonText = new TextDecoder().decode(lzDecompressBytes(rawBytes));
    } else {
      jsonText = new TextDecoder().decode(rawBytes);
    }
  } else if (legacyMatch) {
    expectedType = legacyMatch[1] === 'P2PO' ? 'o' : 'a';
    const ver = legacyMatch[2];
    const rawBytes = base64UrlToBytes(legacyMatch[3]);
    if (ver === '2') {
      const inflated = await inflateWithTimeout(rawBytes, 500);
      if (!inflated) {
        throw new Error('المتصفح لا يدعم فك ضغط كود الربط');
      }
      jsonText = new TextDecoder().decode(inflated);
    } else {
      jsonText = new TextDecoder().decode(rawBytes);
    }
  }

  const parsed = JSON.parse(jsonText) as P2PSignalPayload;
  if (!parsed || (parsed.t !== 'o' && parsed.t !== 'a')) {
    throw new Error('بيانات الكود غير مكتملة أو تالفة');
  }
  if (parsed.t !== expectedType) {
    throw new Error(
      expectedType === 'o'
        ? 'هذا كود غرفة المضيف، يُستخدم لدى الضيف وليس في خانة رد الضيف'
        : 'هذا كود رد الضيف، يُستخدم لدى المضيف لربط اللاعب'
    );
  }
  const sdp = parsed.sd ? rebuildCompactSdp(parsed.sd) : parsed.s;
  if (!sdp || typeof sdp !== 'string') {
    throw new Error('بيانات الاتصال داخل الكود غير صالحة');
  }
  return { ...parsed, s: sdp };
}

function gatherIceDescription(
  pc: RTCPeerConnection,
  maxWaitMs = 2200,
  isOfflineLocal = false
): Promise<RTCSessionDescription> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let hardTimer: number | null = null;
    let settleTimer: number | null = null;
    let mdnsFallbackTimer: number | null = null;

    const cleanup = () => {
      pc.removeEventListener('icegatheringstatechange', onState);
      pc.removeEventListener('icecandidate', onCand);
      if (hardTimer !== null) window.clearTimeout(hardTimer);
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      if (mdnsFallbackTimer !== null) window.clearTimeout(mdnsFallbackTimer);
    };

    const finish = () => {
      if (settled) return;
      settled = true;
      cleanup();
      if (pc.localDescription) {
        resolve(pc.localDescription);
      } else {
        reject(new Error('تعذر توليد عنوان الاتصال المحلي'));
      }
    };

    const onState = () => {
      if (pc.iceGatheringState === 'complete') {
        finish();
      }
    };

    const onCand = (ev: RTCPeerConnectionIceEvent) => {
      if (!ev.candidate) {
        finish();
        return;
      }
      const candStr = ev.candidate.candidate || '';
      const isSrflx = /\btyp\s+srflx\b/i.test(candStr);
      const isIpv4Host =
        /\btyp\s+host\b/i.test(candStr) &&
        /\b(?:\d{1,3}\.){3}\d{1,3}\b/.test(candStr) &&
        !/\.local\b/i.test(candStr);

      if (isSrflx || isIpv4Host) {
        if (mdnsFallbackTimer !== null) {
          window.clearTimeout(mdnsFallbackTimer);
          mdnsFallbackTimer = null;
        }
        if (settleTimer !== null) window.clearTimeout(settleTimer);
        const isOnlineNow =
          !isOfflineLocal && (typeof navigator === 'undefined' || navigator.onLine !== false);
        const waitMs = isOfflineLocal ? 180 : isSrflx ? 220 : isOnlineNow ? 520 : 200;
        settleTimer = window.setTimeout(finish, waitMs);
      } else if (/\.local\b/i.test(candStr) && mdnsFallbackTimer === null && settleTimer === null) {
        mdnsFallbackTimer = window.setTimeout(finish, isOfflineLocal ? 650 : 900);
      }
    };

    if (pc.iceGatheringState === 'complete' && pc.localDescription) {
      finish();
      return;
    }

    pc.addEventListener('icegatheringstatechange', onState);
    pc.addEventListener('icecandidate', onCand);
    hardTimer = window.setTimeout(finish, maxWaitMs);
  });
}

function getPublicIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:global.stun.twilio.com:3478' },
  ];
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const turnUrl = env?.VITE_TURN_URL?.trim();
  if (turnUrl) {
    const turnEntry: RTCIceServer = { urls: turnUrl };
    if (env?.VITE_TURN_USERNAME) turnEntry.username = env.VITE_TURN_USERNAME;
    if (env?.VITE_TURN_CREDENTIAL) turnEntry.credential = env.VITE_TURN_CREDENTIAL;
    servers.push(turnEntry);
  }
  return servers;
}

function createOfflinePeerConnection(): RTCPeerConnection {
  if (typeof RTCPeerConnection === 'undefined') {
    throw new Error('الجهاز الحالي لا يدعم الاتصال المباشر WebRTC P2P');
  }
  // Strict zero-internet LAN/Hotspot ICE (never leaks STUN packets over mobile data)
  return new RTCPeerConnection({
    iceServers: [],
    iceCandidatePoolSize: 0,
  });
}

function createOnlinePeerConnection(): RTCPeerConnection {
  if (typeof RTCPeerConnection === 'undefined') {
    throw new Error('الجهاز الحالي لا يدعم الاتصال المباشر WebRTC P2P');
  }
  return new RTCPeerConnection({
    iceServers: getPublicIceServers(),
  });
}

// ---------- P2P Internal State Types ----------

interface P2PHostMember {
  id: string;
  token: string;
  socialId?: string;
  name: string;
  role: 'host' | 'guest';
  custom: CarCustomization;
  slotIndex: SlotIndex | null;
  connected: boolean;
}

export function fnv1aHashStr(raw: string): string {
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export interface PerfectNegotiationDecision {
  action: 'ignore_offer' | 'rollback_and_accept' | 'accept';
}

export function resolvePerfectNegotiationOffer(
  polite: boolean,
  makingOffer: boolean,
  signalingState: RTCSignalingState
): PerfectNegotiationDecision {
  const offerCollision = makingOffer || signalingState !== 'stable';
  if (!offerCollision) {
    return { action: 'accept' };
  }
  if (!polite) {
    return { action: 'ignore_offer' };
  }
  return {
    action: signalingState === 'have-local-offer' ? 'rollback_and_accept' : 'accept',
  };
}

export interface P2PRenegotiatePayload {
  kind: 'offer' | 'answer';
  sdp: string;
  seq?: number;
}

interface P2PHostPeerConn {
  id: string;
  pc: RTCPeerConnection;
  ctrl: RTCDataChannel;
  sync: RTCDataChannel;
  memberId: string | null;
  pendingIceCandidates: RTCIceCandidateInit[];
  disconnectGraceTimer: number | null;
  iceRestartAttempted: boolean;
  iceRestartAttempts: number;
  isOnline: boolean;
  makingOffer: boolean;
  renegSeq: number;
  seenRemoteRenegKeys: Set<string>;
  onRenegotiate?: (sig: { kind: 'offer' | 'answer'; sdp: string; seq: number }) => void;
  cleanupSignaling?: () => void;
}

interface P2PHostRoomState {
  code: string;
  name: string;
  hostName: string;
  mapTheme: ArenaThemeId;
  arenaLayout: ArenaLayoutId;
  durationSec: number;
  matchSize: MatchSizeId;
  maxPlayers: number;
  botFill: boolean;
  status: 'waiting' | 'playing';
  createdAt: number;
  host: P2PHostMember;
  members: Map<string, P2PHostMember>;
  slots: LanSlotInfo[];
  rematchVotes: Set<string>;
  isRankedMatch?: boolean;
  activeMatchId?: string | null;
}

export type TransportMode = 'none' | 'ws' | 'p2p';

export class LanMultiplayerClient {
  private connected = false;
  private clientId = '';
  private mySocialId = '';
  private readonly clientToken = getOrCreateClientToken();
  private pingMs = 0;
  private rttSamples: number[] = [];
  private endpointLabel = 'Hotspot P2P';
  private disposed = false;
  private cb: LanClientCallbacks = {};
  private matchCb: Pick<LanClientCallbacks, 'onGuestInput' | 'onStateSync' | 'onMatchEvent'> = {};
  private quickChatSeq = 1;

  // Server WebSocket Short-Code Room State (Online / Same Wi-Fi Server)
  private ws: WebSocket | null = null;
  private wsConnected = false;
  private wsConnecting = false;
  private wsUrl = '';
  private wsClientId = '';
  private wsRole: P2PMode = 'none';
  private wsRoom: LanRoomInfo | null = null;
  private wsMySlot: SlotIndex | null = null;
  private wsHostCustom: CarCustomization | null = null;
  private wsGuestPartner: { name: string; custom: CarCustomization } | null = null;
  private wsRooms: LanRoomInfo[] = [];
  private wsLanUrls: string[] = [];
  private wsPingTimer: number | null = null;
  private wsPingInitTimers: number[] = [];
  private coldPingSkipped = false;
  private wsReconnectTimer: number | null = null;
  private wsReconnectAttempt = 0;
  private wsReclaimRetryTimer: number | null = null;
  private wsReclaimRetryCount = 0;
  private wsActionTimer: number | null = null;
  private wsPendingSend: Array<Record<string, unknown>> = [];
  private wsLastJoinRequest: Record<string, unknown> | null = null;
  private wsHostPassword = '';
  private wsGuestPassword = '';
  private wsGuestProfile: { guestName: string; custom: CarCustomization } | null = null;
  private pendingCreateWaiters: Array<{
    resolve: (room: LanRoomInfo) => void;
    reject: (err: Error) => void;
    timer: number;
  }> = [];

  // 100% Offline Hotspot / Wi-Fi Direct P2P State
  private p2pMode: P2PMode = 'none';
  private p2pHostRoom: P2PHostRoomState | null = null;
  private p2pPendingPeers = new Map<string, P2PHostPeerConn>();
  private p2pPeers = new Map<string, P2PHostPeerConn>();
  private p2pPeerPings = new Map<string, number>();
  private p2pPeerPingEma = new Map<string, number>();
  private p2pPeerSeq = 0;

  private p2pGuestPc: RTCPeerConnection | null = null;
  private p2pGuestCtrl: RTCDataChannel | null = null;
  private p2pGuestSync: RTCDataChannel | null = null;
  private p2pGuestPendingIce: RTCIceCandidateInit[] = [];
  private p2pGuestDisconnectTimer: number | null = null;
  private p2pGuestIceRestarted = false;
  private p2pGuestIceRestartAttempts = 0;
  private p2pGuestIceRestartInFlight = false;
  private p2pGuestIsOnline = false;
  private p2pGuestMakingOffer = false;
  private p2pGuestRenegSeq = 0;
  private p2pGuestSeenRenegKeys = new Set<string>();
  private p2pGuestOnRenegotiate?: (sig: { kind: 'offer' | 'answer'; sdp: string; seq: number }) => void;
  private p2pGuestCleanupSignaling?: () => void;
  private p2pGuestLastJumpSeq = 0;
  private p2pGuestHello: { guestName: string; custom: CarCustomization } | null = null;
  private p2pGuestRoom: LanRoomInfo | null = null;
  private p2pGuestHostCustom: CarCustomization | null = null;
  private p2pGuestHostName = '';
  private p2pGuestMySlot: SlotIndex | null = null;
  private p2pGuestJoined = false;
  private p2pGuestHelloRetryTimer: number | null = null;
  private p2pPendingKickTimers = new Set<number>();
  private p2pPingTimer: number | null = null;

  setCallbacks(callbacks: LanClientCallbacks) {
    this.cb = callbacks;
  }

  setSocialPlayerId(socialId: string) {
    const clean = String(socialId || '').replace(/\D/g, '').slice(0, 6);
    if (!/^[1-9]\d{5}$/.test(clean)) return;
    this.mySocialId = clean;
    if (this.isWsConnected()) {
      this.sendWs({ type: 'social_register', playerId: clean });
    }
    if (this.p2pMode === 'host' && this.p2pHostRoom) {
      this.p2pHostRoom.host.socialId = clean;
      const ser = this.serializeP2PRoom(this.p2pHostRoom);
      this.broadcastP2PRoom({
        type: 'roster_updated',
        room: ser,
        slots: ser.slots,
        hostCustom: this.p2pHostRoom.host.custom,
      });
    }
  }

  setMatchHandlers(handlers: Pick<LanClientCallbacks, 'onGuestInput' | 'onStateSync' | 'onMatchEvent'>) {
    this.matchCb = handlers;
  }

  getTransportMode(): TransportMode {
    if (this.wsRole !== 'none') return 'ws';
    if (this.p2pMode !== 'none') return 'p2p';
    return 'none';
  }

  getP2PMode(): P2PMode {
    if (this.wsRole !== 'none') return this.wsRole;
    return this.p2pMode;
  }

  getActiveRole(): P2PMode {
    return this.wsRole !== 'none' ? this.wsRole : this.p2pMode;
  }

  getClientId(): string {
    return this.clientId || this.wsClientId;
  }

  getPingMs(): number {
    return this.pingMs;
  }

  getP2PPeerPing(playerId: string | null | undefined): number | null {
    if (!playerId) return null;
    return this.p2pPeerPings.get(playerId) ?? null;
  }

  getConnectedP2PCount(): number {
    return this.p2pPeers.size;
  }

  isWsConnected(): boolean {
    return this.wsConnected && Boolean(this.ws && this.ws.readyState === WebSocket.OPEN);
  }

  isWsConnecting(): boolean {
    return (
      !this.isWsConnected() &&
      (this.wsConnecting || Boolean(this.ws && this.ws.readyState === WebSocket.CONNECTING))
    );
  }

  isConnected(): boolean {
    return this.connected || this.isWsConnected();
  }

  private getDefaultWsUrl(): string {
    return buildWsUrl() ?? '';
  }

  private emitStatus() {
    if (this.disposed) return;
    const isOnlineWs = this.isWsConnected();
    const effectiveConnected = this.p2pMode !== 'none' ? this.connected : isOnlineWs;
    const label =
      this.p2pMode !== 'none'
        ? this.endpointLabel
        : isOnlineWs
          ? 'خادم الغرف السريع'
          : 'أوفلاين P2P';
    this.cb.onStatusChange?.(
      effectiveConnected,
      this.wsLanUrls,
      this.pingMs,
      label,
      this.getClientId()
    );
  }

  private resolveSlotFromRoom(room: LanRoomInfo | null | undefined, fallback: SlotIndex | null): SlotIndex | null {
    if (!room || !Array.isArray(room.slots)) return fallback;
    const cid = this.getClientId();
    if (cid) {
      const byCid = room.slots.find((s) => !s.isBot && s.playerId === cid);
      if (byCid) return byCid.slotIndex;
    }
    if (this.mySocialId) {
      const bySocial = room.slots.find((s) => !s.isBot && s.socialId === this.mySocialId);
      if (bySocial) return bySocial.slotIndex;
    }
    return fallback;
  }

  private pushSmoothedPingSample(rawSample: number): number {
    const sample = Math.max(1, Math.min(2500, Math.round(rawSample)));
    // Skip an inflated cold-handshake outlier before baseline is established
    if (this.rttSamples.length === 0 && sample > 450 && !this.coldPingSkipped) {
      this.coldPingSkipped = true;
      return this.pingMs;
    }
    let filtered = sample;
    if (this.rttSamples.length >= 3) {
      const sorted = [...this.rttSamples].sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)];
      // Reject isolated single-frame / GC spikes (>2.2x median + 25ms)
      if (sample > median * 2.2 + 25) {
        filtered = Math.round(median * 1.45 + 12);
      }
    }
    this.rttSamples.push(filtered);
    if (this.rttSamples.length > 6) this.rttSamples.shift();

    const ordered = [...this.rttSamples].sort((a, b) => a - b);
    // Trimmed low-biased mean (average lower half + median) for steady game ping readout
    const trimEnd = Math.max(1, Math.ceil(ordered.length * 0.65));
    let sum = 0;
    for (let i = 0; i < trimEnd; i++) sum += ordered[i];
    const target = sum / trimEnd;
    if (this.pingMs <= 0) {
      this.pingMs = Math.max(1, Math.round(target));
    } else if (target < this.pingMs) {
      // Recover quickly when real RTT drops after a transient spike or cold handshake
      this.pingMs = Math.max(1, Math.round(this.pingMs * 0.45 + target * 0.55));
    } else {
      this.pingMs = Math.max(1, Math.round(this.pingMs * 0.75 + target * 0.25));
    }
    return this.pingMs;
  }

  private sendWsPingNow() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.ws.bufferedAmount < 2048) {
      try {
        this.ws.send(`{"type":"ping","t":${Math.round(performance.now() * 10) / 10}}`);
      } catch {
        // ignore
      }
    }
  }

  private startWsPingLoop() {
    this.stopWsPingLoop();
    this.rttSamples = [];
    this.coldPingSkipped = false;
    // Wait briefly so initial welcome + social_register burst doesn't inflate the first RTT reading
    const t1 = window.setTimeout(() => {
      if (!this.disposed) this.sendWsPingNow();
    }, 350);
    const t2 = window.setTimeout(() => {
      if (!this.disposed) this.sendWsPingNow();
    }, 900);
    this.wsPingInitTimers.push(t1, t2);
    this.wsPingTimer = window.setInterval(() => {
      this.sendWsPingNow();
    }, 1500);
  }

  private stopWsPingLoop() {
    for (const id of this.wsPingInitTimers) {
      window.clearTimeout(id);
    }
    this.wsPingInitTimers = [];
    if (this.wsPingTimer !== null) {
      window.clearInterval(this.wsPingTimer);
      this.wsPingTimer = null;
    }
  }

  private clearWsActionTimer() {
    if (this.wsActionTimer !== null) {
      window.clearTimeout(this.wsActionTimer);
      this.wsActionTimer = null;
    }
  }

  private armWsActionTimeout(errorMessage: string, ms = 12000) {
    this.clearWsActionTimer();
    this.wsActionTimer = window.setTimeout(() => {
      this.wsActionTimer = null;
      if (this.disposed) return;
      this.wsPendingSend = [];
      this.rejectPendingCreateWaiters(errorMessage);
      this.cb.onRoomError?.(errorMessage);
    }, ms);
  }

  private resolvePendingCreateWaiters(room: LanRoomInfo) {
    const waiters = this.pendingCreateWaiters.splice(0);
    for (const w of waiters) {
      window.clearTimeout(w.timer);
      w.resolve(room);
    }
  }

  private rejectPendingCreateWaiters(message: string) {
    const waiters = this.pendingCreateWaiters.splice(0);
    for (const w of waiters) {
      window.clearTimeout(w.timer);
      w.reject(new Error(message));
    }
  }

  private enqueueWsPending(payload: Record<string, unknown>) {
    const type = String(payload.type || '');
    if (type) {
      this.wsPendingSend = this.wsPendingSend.filter((item) => String(item.type || '') !== type);
    }
    this.wsPendingSend.push(payload);
  }

  private sendWs(payload: Record<string, unknown>): boolean {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(payload));
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  reconnectWithFreshEndpoint() {
    if (this.disposed) return;
    if (this.wsReconnectTimer !== null) {
      window.clearTimeout(this.wsReconnectTimer);
      this.wsReconnectTimer = null;
    }
    this.wsReconnectAttempt = 0;
    this.wsUrl = '';
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onclose = null;
        this.ws.onerror = null;
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.wsConnected = false;
    this.wsConnecting = true;
    this.stopWsPingLoop();
    if (this.p2pMode === 'none') {
      this.connected = false;
    }
    this.emitStatus();
    this.connectWs(undefined, true);
  }

  connectWs(customWsUrl?: string, forceResolve = false) {
    if (this.disposed || typeof window === 'undefined' || typeof WebSocket === 'undefined') return;
    const preservePrivateLan = !customWsUrl && this.isPrivateLanWsUrl(this.wsUrl);
    if (!customWsUrl && !preservePrivateLan && (forceResolve || !this.wsUrl || !this.wsConnected)) {
      this.wsConnecting = true;
      this.emitStatus();
      void resolveGameServerBaseUrl(forceResolve)
        .then((base) => {
          if (this.disposed) return;
          const resolvedWs = buildWsUrl(base);
          if (resolvedWs) {
            this.openWsConnection(resolvedWs);
          } else {
            this.wsConnecting = false;
            this.emitStatus();
            if (this.wsActionTimer !== null || this.pendingCreateWaiters.length > 0 || this.wsPendingSend.length > 0) {
              const errMsg =
                'تعذر الوصول إلى خادم اللعب السريع — تأكد من الإنترنت أو جرّب وضع "باركود أوفلاين QR".';
              this.clearWsActionTimer();
              this.wsPendingSend = [];
              this.rejectPendingCreateWaiters(errMsg);
              this.cb.onRoomError?.(errMsg);
            }
          }
        })
        .catch(() => {
          if (this.disposed) return;
          this.wsConnecting = false;
          this.emitStatus();
        });
      return;
    }
    let targetUrl = customWsUrl || this.wsUrl || this.getDefaultWsUrl();
    if (window.location.protocol === 'https:' && /^ws:\/\//i.test(targetUrl)) {
      targetUrl = this.getDefaultWsUrl();
    }
    if (!targetUrl) {
      this.wsConnecting = false;
      this.emitStatus();
      return;
    }
    this.openWsConnection(targetUrl);
  }

  private openWsConnection(targetUrl: string) {
    if (this.disposed || typeof window === 'undefined' || typeof WebSocket === 'undefined') return;
    if (
      this.ws &&
      this.wsUrl === targetUrl &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    if (this.wsReconnectTimer !== null) {
      window.clearTimeout(this.wsReconnectTimer);
      this.wsReconnectTimer = null;
    }

    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onclose = null;
        this.ws.onerror = null;
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }

    this.wsUrl = targetUrl;
    this.wsConnected = false;
    this.wsConnecting = true;
    this.emitStatus();

    try {
      const ws = new WebSocket(targetUrl);
      this.ws = ws;

      ws.onopen = () => {
        if (this.disposed || this.ws !== ws) {
          try { ws.close(); } catch { /* ignore */ }
          return;
        }
        this.wsConnecting = false;
        this.wsConnected = true;
        this.wsReconnectAttempt = 0;
        this.startWsPingLoop();
        if (this.mySocialId) {
          this.sendWs({ type: 'social_register', playerId: this.mySocialId });
        }
        if (this.wsRole === 'host' && this.wsRoom) {
          this.sendWs({
            type: 'reclaim_room',
            code: this.wsRoom.code,
            clientToken: this.clientToken,
            ...(this.mySocialId ? { socialId: this.mySocialId } : {}),
            restoreIfMissing: true,
            status: this.wsRoom.status,
            isPrivate: Boolean(this.wsRoom.isPrivate),
            password: this.wsHostPassword,
            hostName: this.wsRoom.hostName,
            roomName: this.wsRoom.name,
            mapTheme: this.wsRoom.mapTheme,
            arenaLayout: this.wsRoom.arenaLayout,
            durationSec: this.wsRoom.durationSec,
            matchSize: this.wsRoom.matchSize,
            botFill: this.wsRoom.botFill,
          });
        } else if (this.wsRole === 'guest' && this.wsRoom) {
          this.sendWs({
            type: 'reclaim_guest',
            code: this.wsRoom.code,
            clientToken: this.clientToken,
            ...(this.mySocialId ? { socialId: this.mySocialId } : {}),
            autoRejoinIfHostRestored: true,
            preferredSlot: this.wsMySlot,
            password: this.wsGuestPassword,
            retryCount: this.wsReclaimRetryCount,
            guestName: this.wsGuestProfile?.guestName,
            custom: this.wsGuestProfile?.custom,
          });
        }
        while (this.wsPendingSend.length > 0) {
          const item = this.wsPendingSend.shift();
          if (item) this.sendWs(item);
        }
        this.emitStatus();
      };

      ws.onmessage = (ev) => {
        if (this.disposed || this.ws !== ws) return;
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        const type = String(msg.type || '');
        if (type === 'welcome') {
          this.wsConnected = true;
          this.wsReconnectAttempt = 0;
          this.wsClientId = String(msg.clientId || '');
          if (this.p2pMode === 'none') {
            this.clientId = this.wsClientId;
            this.connected = true;
            this.endpointLabel = this.isPrivateLanWsUrl(targetUrl)
              ? 'شبكة LAN المحلية'
              : 'خادم الغرف السريع';
          }
          this.wsLanUrls = Array.isArray(msg.lanUrls) ? (msg.lanUrls as string[]) : [];
          this.wsRooms = Array.isArray(msg.rooms) ? (msg.rooms as LanRoomInfo[]) : [];
          this.cb.onRoomsList?.(this.wsRooms);
          this.emitStatus();
          return;
        }
        if (type === 'reclaim_pending') {
          if (this.wsRole === 'guest' && this.wsRoom && this.wsReclaimRetryCount < 3) {
            this.wsReclaimRetryCount += 1;
            if (this.wsReclaimRetryTimer !== null) {
              window.clearTimeout(this.wsReclaimRetryTimer);
            }
            this.wsReclaimRetryTimer = window.setTimeout(() => {
              this.wsReclaimRetryTimer = null;
              if (this.disposed || this.wsRole !== 'guest' || !this.wsRoom) return;
              this.sendWs({
                type: 'reclaim_guest',
                code: this.wsRoom.code,
                clientToken: this.clientToken,
                ...(this.mySocialId ? { socialId: this.mySocialId } : {}),
                autoRejoinIfHostRestored: true,
                preferredSlot: this.wsMySlot,
                password: this.wsGuestPassword,
                retryCount: this.wsReclaimRetryCount,
                guestName: this.wsGuestProfile?.guestName,
                custom: this.wsGuestProfile?.custom,
              });
            }, 900);
          }
          return;
        }
        if (type === 'rooms_list') {
          this.wsRooms = Array.isArray(msg.rooms) ? (msg.rooms as LanRoomInfo[]) : [];
          this.cb.onRoomsList?.(this.wsRooms);
          return;
        }
        if (type === 'room_redirect' && typeof msg.wsUrl === 'string' && msg.wsUrl) {
          if (typeof window !== 'undefined' && window.location.protocol === 'https:' && /^ws:\/\//i.test(msg.wsUrl)) {
            this.clearWsActionTimer();
            this.wsPendingSend = [];
            this.wsLastJoinRequest = null;
            this.cb.onRoomError?.(
              'الغرفة على شبكة واي فاي محلية (HTTP) ولا يمكن فتحها من رابط HTTPS — استخدم وضع "باركود أوفلاين QR" أو افتحا نفس الرابط.'
            );
            return;
          }
          const pendingJoin =
            this.wsPendingSend.find((p) => p.type === 'join_room') ?? this.wsLastJoinRequest;
          if (pendingJoin) {
            this.wsPendingSend = [pendingJoin];
          } else if (msg.code) {
            this.wsPendingSend = [
              {
                type: 'join_room',
                code: msg.code,
                clientToken: this.clientToken,
              },
            ];
          }
          this.connectWs(msg.wsUrl);
          return;
        }
        if (type === 'pong') {
          const sent = Number(msg.t || 0);
          if (sent > 0) {
            this.pushSmoothedPingSample(performance.now() - sent);
            this.emitStatus();
          }
          return;
        }
        if (type === 'room_created') {
          this.clearWsActionTimer();
          this.wsReclaimRetryCount = 0;
          this.wsRole = 'host';
          this.wsRoom = msg.room as LanRoomInfo;
          this.wsLanUrls = Array.isArray(msg.lanUrls) ? (msg.lanUrls as string[]) : this.wsLanUrls;
          this.clientId = this.wsClientId;
          this.wsMySlot = this.resolveSlotFromRoom(this.wsRoom, this.wsMySlot);
          this.connected = true;
          this.resolvePendingCreateWaiters(this.wsRoom);
          this.cb.onRoomCreated?.(this.wsRoom, this.wsLanUrls);
          this.sendWsPingNow();
          this.emitStatus();
          return;
        }
        if (type === 'room_joined') {
          this.clearWsActionTimer();
          this.wsReclaimRetryCount = 0;
          this.wsLastJoinRequest = null;
          this.wsRole = 'guest';
          this.wsRoom = msg.room as LanRoomInfo;
          this.wsHostCustom = (msg.hostCustom as CarCustomization) ?? null;
          this.clientId = this.wsClientId;
          this.wsMySlot =
            typeof msg.mySlot === 'number' && Number.isInteger(msg.mySlot) && msg.mySlot >= 0 && msg.mySlot <= 7
              ? (msg.mySlot as SlotIndex)
              : this.resolveSlotFromRoom(this.wsRoom, null);
          this.connected = true;
          this.cb.onLobbyPartnerChange?.(this.getLobbyPartner());
          this.cb.onLobbyMembersChange?.(this.getLobbyMembers());
          this.cb.onRoomJoined?.(this.wsRoom, this.wsHostCustom as CarCustomization);
          this.sendWsPingNow();
          this.emitStatus();
          return;
        }
        if (type === 'guest_joined') {
          const gName = String(msg.guestName || 'لاعب جديد');
          const gCustom = msg.guestCustom as CarCustomization;
          this.wsRoom = msg.room as LanRoomInfo;
          this.wsGuestPartner = gCustom ? { name: gName, custom: { ...gCustom } } : null;
          this.cb.onLobbyPartnerChange?.(this.getLobbyPartner());
          this.cb.onLobbyMembersChange?.(this.getLobbyMembers());
          this.cb.onGuestJoined?.(gName, gCustom, this.wsRoom);
          return;
        }
        if (type === 'quick_match_status') {
          const matchSize = (
            msg.matchSize === '2v2' || msg.matchSize === '3v3' || msg.matchSize === '4v4'
              ? msg.matchSize
              : '1v1'
          ) as MatchSizeId;
          this.cb.onQuickMatchStatus?.({
            queued: msg.queued === true,
            queueSize: Math.max(0, Math.round(Number(msg.queueSize) || 0)),
            matchSize,
            ranked: msg.ranked === true,
            elapsedSec: Math.max(0, Math.round(Number(msg.elapsedSec) || 0)),
            windowMmr: Math.max(0, Math.round(Number(msg.windowMmr) || 120)),
            neededPlayers: Math.max(2, Math.round(Number(msg.neededPlayers) || 2)),
            timedOut: false,
          });
          return;
        }
        if (type === 'quick_match_timeout') {
          const matchSize = (
            msg.matchSize === '2v2' || msg.matchSize === '3v3' || msg.matchSize === '4v4'
              ? msg.matchSize
              : '1v1'
          ) as MatchSizeId;
          this.cb.onQuickMatchStatus?.({
            queued: false,
            queueSize: 0,
            matchSize,
            ranked: msg.ranked === true,
            elapsedSec: Math.max(0, Math.round(Number(msg.elapsedSec) || 90)),
            windowMmr: 0,
            neededPlayers: Math.max(2, Math.round(Number(msg.neededPlayers) || 2)),
            timedOut: true,
          });
          return;
        }
        if (type === 'quick_match_found') {
          const matchSize = (
            msg.matchSize === '2v2' || msg.matchSize === '3v3' || msg.matchSize === '4v4'
              ? msg.matchSize
              : '1v1'
          ) as MatchSizeId;
          const role = msg.role === 'host' ? 'host' : 'guest';
          this.cb.onQuickMatchFound?.({
            code: String(msg.code || ''),
            matchId: typeof msg.matchId === 'string' && msg.matchId ? msg.matchId : undefined,
            ranked: msg.ranked === true,
            matchSize,
            role,
            opponentName: typeof msg.opponentName === 'string' ? msg.opponentName : undefined,
            opponentMmr: typeof msg.opponentMmr === 'number' ? msg.opponentMmr : undefined,
          });
          return;
        }
        if (type === 'guest_left') {
          if (this.wsRoom?.members) {
            const leftName = String(msg.name || '');
            this.wsRoom = {
              ...this.wsRoom,
              members: this.wsRoom.members.filter((m) => m.name !== leftName || m.role === 'host'),
            };
          }
          this.wsGuestPartner = null;
          this.cb.onLobbyPartnerChange?.(this.getLobbyPartner());
          this.cb.onLobbyMembersChange?.(this.getLobbyMembers());
          this.cb.onGuestLeft?.(String(msg.name || ''));
          return;
        }
        if (type === 'room_closed') {
          this.clearWsActionTimer();
          if (this.wsReclaimRetryTimer !== null) {
            window.clearTimeout(this.wsReclaimRetryTimer);
            this.wsReclaimRetryTimer = null;
          }
          this.wsReclaimRetryCount = 0;
          this.wsHostPassword = '';
          this.wsGuestPassword = '';
          this.wsLastJoinRequest = null;
          this.wsGuestProfile = null;
          this.wsRole = 'none';
          this.wsRoom = null;
          this.wsMySlot = null;
          this.wsHostCustom = null;
          this.wsGuestPartner = null;
          this.cb.onLobbyPartnerChange?.(null);
          this.cb.onLobbyMembersChange?.([]);
          this.emitStatus();
          this.cb.onRoomClosed?.(String(msg.reason || 'closed'));
          return;
        }
        if (type === 'match_started') {
          if (msg.room) this.wsRoom = msg.room as LanRoomInfo;
          if (typeof msg.myClientId === 'string' && msg.myClientId) {
            this.wsClientId = msg.myClientId;
            this.clientId = msg.myClientId;
          }
          if (typeof msg.mySlot === 'number' && Number.isInteger(msg.mySlot) && msg.mySlot >= 0 && msg.mySlot <= 7) {
            this.wsMySlot = msg.mySlot as SlotIndex;
          } else {
            this.wsMySlot = this.resolveSlotFromRoom(this.wsRoom, null);
          }
          this.cb.onLobbyMembersChange?.(this.getLobbyMembers());
          this.handleInboundMessage({ ...msg, mySlot: this.wsMySlot });
          return;
        }
        if (type === 'team_assigned') {
          if (msg.room) this.wsRoom = msg.room as LanRoomInfo;
          this.wsMySlot =
            typeof msg.mySlot === 'number' && Number.isInteger(msg.mySlot) && msg.mySlot >= 0 && msg.mySlot <= 7
              ? (msg.mySlot as SlotIndex)
              : null;
          this.handleInboundMessage(msg);
          return;
        }
        if (type === 'roster_updated') {
          if (msg.room) {
            this.wsRoom = msg.room as LanRoomInfo;
            this.wsMySlot = this.resolveSlotFromRoom(this.wsRoom, this.wsMySlot);
            this.cb.onLobbyPartnerChange?.(this.getLobbyPartner());
            this.cb.onLobbyMembersChange?.(this.getLobbyMembers());
          }
          this.handleInboundMessage(msg);
          return;
        }
        if (type === 'returned_to_lobby') {
          if (msg.room) {
            this.wsRoom = msg.room as LanRoomInfo;
            this.wsMySlot = this.resolveSlotFromRoom(this.wsRoom, this.wsMySlot);
            this.cb.onLobbyPartnerChange?.(this.getLobbyPartner());
            this.cb.onLobbyMembersChange?.(this.getLobbyMembers());
          }
          this.handleInboundMessage(msg);
          return;
        }
        this.handleInboundMessage(msg);
      };

      ws.onclose = () => {
        if (this.ws === ws) {
          const wasConnected = this.wsConnected;
          this.ws = null;
          this.wsConnected = false;
          this.wsConnecting = false;
          this.stopWsPingLoop();
          if (this.p2pMode === 'none') {
            this.connected = false;
          }
          this.emitStatus();
          const onPrivateLan = this.isPrivateLanWsUrl(this.wsUrl);
          if (
            !this.disposed &&
            (this.wsRole !== 'none' ||
              (!onPrivateLan && (typeof navigator === 'undefined' || navigator.onLine !== false)))
          ) {
            const delayMs = Math.min(
              15_000,
              Math.round(1200 * Math.pow(1.6, Math.min(5, this.wsReconnectAttempt)) + Math.random() * 400)
            );
            const shouldForceResolve = !onPrivateLan && (!wasConnected || this.wsReconnectAttempt >= 1);
            this.wsReconnectAttempt += 1;
            this.wsReconnectTimer = window.setTimeout(() => {
              this.wsReconnectTimer = null;
              this.connectWs(onPrivateLan ? this.wsUrl : undefined, shouldForceResolve);
            }, delayMs);
          }
        }
      };

      ws.onerror = () => {
        // Handled cleanly by onclose
      };
    } catch {
      this.wsConnected = false;
      this.wsConnecting = false;
      this.emitStatus();
    }
  }

  refreshRooms() {
    if (this.isWsConnected()) {
      this.sendWs({ type: 'scan_lan' });
      this.sendWs({ type: 'list_rooms' });
    } else {
      this.connectWs();
    }
  }

  private isPrivateLanWsUrl(urlStr: string): boolean {
    return /^ws:\/\/(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(urlStr);
  }

  refreshLocalLanRooms() {
    if (this.isWsConnected() && this.isPrivateLanWsUrl(this.wsUrl)) {
      this.sendWs({ type: 'scan_lan' });
      this.sendWs({ type: 'list_rooms' });
    }
  }

  connectLocalLanServer(rawHostOrUrl: string): { ok: boolean; error?: string; wsUrl?: string } {
    if (typeof window === 'undefined') {
      return { ok: false, error: 'Unavailable' };
    }
    const cleaned = String(rawHostOrUrl || '').trim().replace(/\/+$/, '');
    if (!cleaned) {
      return { ok: false, error: 'أدخل عنوان IP المحلي (مثال: 192.168.43.1:3000)' };
    }
    const stripped = cleaned.replace(/^(https?|wss?):\/\//i, '').replace(/\/(ws|api(\/.*)?)$/i, '');
    const hostPortMatch = stripped.match(/^([a-zA-Z0-9.-]+)(?::(\d+))?/);
    if (!hostPortMatch) {
      return { ok: false, error: 'صيغة عنوان IP غير صحيحة' };
    }
    const hostname = hostPortMatch[1];
    const port = hostPortMatch[2] || '3000';
    const isLocalHost =
      /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/i.test(
        hostname
      ) || hostname.endsWith('.local');
    if (!isLocalHost) {
      return { ok: false, error: 'هذا الوضع مخصص لعناوين الشبكة المحلية LAN فقط (192.168.x.x / localhost)' };
    }
    if (window.location.protocol === 'https:') {
      return {
        ok: false,
        error:
          'المتصفح يعمل عبر HTTPS ويحجب خادم LAN غير المشفر (ws://) — استخدم وضع "باركود هوتسبوت المباشر" بالأعلى للعب بدون إنترنت.',
      };
    }
    const wsUrl = `ws://${hostname}:${port}/ws`;
    this.connectWs(wsUrl, false);
    return { ok: true, wsUrl };
  }

  async scanLocalLanServers(): Promise<
    Array<{ host: string; httpUrl: string; wsUrl: string; roomsCount: number }>
  > {
    if (typeof window === 'undefined' || window.location.protocol === 'https:') {
      return [];
    }
    const hosts = new Set<string>();
    const locHost = window.location.hostname;
    const locPort = window.location.port || (window.location.protocol === 'http:' ? '3000' : '');
    if (
      /^(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(locHost) &&
      locPort
    ) {
      hosts.add(`${locHost}:${locPort}`);
    }
    // Common Android / iOS / Windows Hotspot & router LAN gateways + default dev port
    [
      '192.168.43.1:3000',
      '192.168.49.1:3000',
      '172.20.10.1:3000',
      '192.168.137.1:3000',
      '192.168.1.1:3000',
      '192.168.0.1:3000',
      'localhost:3000',
    ].forEach((h) => hosts.add(h));

    const results: Array<{ host: string; httpUrl: string; wsUrl: string; roomsCount: number }> = [];
    await Promise.allSettled(
      Array.from(hosts).map(async (host) => {
        const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = ac ? window.setTimeout(() => ac.abort(), 950) : null;
        try {
          const httpUrl = `http://${host}`;
          const res = await fetch(`${httpUrl}/api/health`, {
            method: 'GET',
            cache: 'no-store',
            ...(ac ? { signal: ac.signal } : {}),
          });
          if (!res.ok) return;
          const j = (await res.json()) as { ok?: boolean; rooms?: number };
          if (j?.ok) {
            results.push({
              host,
              httpUrl,
              wsUrl: `ws://${host}/ws`,
              roomsCount: Math.max(0, Number(j.rooms) || 0),
            });
          }
        } catch {
          // Host unreachable on this LAN
        } finally {
          if (timer !== null) window.clearTimeout(timer);
        }
      })
    );
    return results;
  }

  createRoom(cfg: {
    code?: string;
    hostName: string;
    roomName: string;
    mapTheme: ArenaThemeId;
    arenaLayout?: ArenaLayoutId;
    durationSec: number;
    matchSize: MatchSizeId;
    botFill?: boolean;
    password?: string;
    isPrivate?: boolean;
    strictCode?: boolean;
    custom: CarCustomization;
  }) {
    this.cleanupP2P();
    this.wsHostPassword = cfg.password ?? '';
    const payload = {
      type: 'create_room',
      code: cfg.code,
      hostName: cfg.hostName,
      roomName: cfg.roomName,
      mapTheme: cfg.mapTheme,
      arenaLayout: cfg.arenaLayout ?? 'classic',
      durationSec: cfg.durationSec,
      matchSize: cfg.matchSize,
      botFill: cfg.botFill !== false,
      password: cfg.password ?? '',
      isPrivate: cfg.isPrivate === true,
      strictCode: cfg.strictCode === true,
      custom: cfg.custom,
      clientToken: this.clientToken,
      ...(this.mySocialId ? { socialId: this.mySocialId } : {}),
    };
    this.armWsActionTimeout(
      'تعذر الاتصال بخادم الغرف السريع — تأكد من الإنترنت وفتح اللعبة من نفس الرابط المباشر، أو استخدم وضع "باركود أوفلاين QR".'
    );
    if (!this.sendWs(payload)) {
      this.enqueueWsPending(payload);
      const keepLan = this.isPrivateLanWsUrl(this.wsUrl);
      this.connectWs(keepLan ? this.wsUrl : undefined, !keepLan);
    }
  }

  createRoomAndWait(
    cfg: {
      code?: string;
      hostName: string;
      roomName: string;
      mapTheme: ArenaThemeId;
      arenaLayout?: ArenaLayoutId;
      durationSec: number;
      matchSize: MatchSizeId;
      botFill?: boolean;
      password?: string;
      isPrivate?: boolean;
      strictCode?: boolean;
      custom: CarCustomization;
    },
    timeoutMs = 12000
  ): Promise<LanRoomInfo> {
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => {
        const idx = this.pendingCreateWaiters.findIndex((w) => w.resolve === resolve);
        if (idx >= 0) this.pendingCreateWaiters.splice(idx, 1);
        reject(new Error('تعذر إنشاء غرفة الدعوة — تأكد من الاتصال بالإنترنت'));
      }, timeoutMs);
      this.pendingCreateWaiters.push({ resolve, reject, timer });
      this.createRoom(cfg);
    });
  }

  joinRoom(
    code: string,
    guestName: string,
    custom: CarCustomization,
    password = '',
    targetWsUrl?: string
  ) {
    this.cleanupP2P();
    const cleaned = normalizeRoomKey(code);
    if (cleaned.length < 4) {
      this.cb.onRoomError?.('أدخل كود الغرفة المكون من 4 أرقام');
      return;
    }
    this.wsGuestPassword = password;
    this.wsGuestProfile = { guestName, custom: { ...custom } };
    const payload = {
      type: 'join_room',
      code: cleaned,
      guestName,
      custom,
      password,
      clientToken: this.clientToken,
      ...(this.mySocialId ? { socialId: this.mySocialId } : {}),
    };
    this.wsLastJoinRequest = payload;
    this.armWsActionTimeout(
      'انتهت مهلة الاتصال بالغرفة — تأكد من اتصال الإنترنت وخادم اللعبة أو جرّب "باركود أوفلاين QR".'
    );
    const safeTargetWsUrl =
      targetWsUrl && !(typeof window !== 'undefined' && window.location.protocol === 'https:' && /^ws:\/\//i.test(targetWsUrl))
        ? targetWsUrl
        : undefined;
    if (safeTargetWsUrl && safeTargetWsUrl !== this.wsUrl) {
      this.enqueueWsPending(payload);
      this.connectWs(safeTargetWsUrl);
      return;
    }
    if (!this.sendWs(payload)) {
      this.enqueueWsPending(payload);
      const keepLan = this.isPrivateLanWsUrl(this.wsUrl);
      this.connectWs(keepLan ? this.wsUrl : undefined, !keepLan);
    }
  }

  joinQuickMatch(opts: {
    playerName: string;
    custom: CarCustomization;
    matchSize: MatchSizeId;
    ranked: boolean;
    mmr: number;
    mapTheme: ArenaThemeId;
    arenaLayout: ArenaLayoutId;
    durationSec: number;
  }) {
    this.cleanupP2P();
    this.p2pMode = 'none';
    const payload = {
      type: 'quick_match_join',
      clientToken: this.clientToken,
      ...(this.mySocialId ? { socialId: this.mySocialId } : {}),
      playerName: opts.playerName,
      custom: opts.custom,
      matchSize: opts.matchSize,
      ranked: opts.ranked,
      mmr: Math.round(opts.mmr ?? 450),
      mapTheme: opts.mapTheme,
      arenaLayout: opts.arenaLayout,
      durationSec: opts.durationSec,
    };
    if (!this.sendWs(payload)) {
      this.enqueueWsPending(payload);
      this.connectWs(undefined, true);
    }
  }

  leaveQuickMatch() {
    this.wsPendingSend = this.wsPendingSend.filter((item) => item.type !== 'quick_match_join');
    this.sendWs({ type: 'quick_match_leave' });
  }

  private handleInboundMessage(msg: Record<string, unknown>) {
    const type = String(msg.type || '');

    if (type === 'pong') {
      const sent = Number(msg.t || 0);
      if (sent > 0) {
        const sample = Math.max(1, Math.min(2500, Math.round(performance.now() - sent)));
        if (this.p2pMode === 'host' && typeof msg.pid === 'string' && msg.pid) {
          const prevEma = this.p2pPeerPingEma.get(msg.pid);
          if (prevEma === undefined && sample > 450) {
            return;
          }
          const capped = prevEma !== undefined && sample > prevEma * 2.2 + 25 ? Math.round(prevEma * 1.45 + 12) : sample;
          const nextEma = prevEma === undefined ? capped : Math.round(prevEma * 0.65 + capped * 0.35);
          this.p2pPeerPingEma.set(msg.pid, nextEma);
          this.p2pPeerPings.set(msg.pid, nextEma);
          const vals = Array.from(this.p2pPeerPings.values());
          this.pingMs = vals.length > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : nextEma;
        } else {
          this.pushSmoothedPingSample(sample);
        }
        this.cb.onStatusChange?.(
          this.connected,
          this.wsLanUrls,
          this.pingMs,
          this.endpointLabel,
          this.clientId
        );
      }
    } else if (type === 'room_created') {
      const createdRoom = msg.room as LanRoomInfo;
      this.cb.onRoomCreated?.(createdRoom, []);
    } else if (type === 'room_joined') {
      if (typeof msg.assignedClientId === 'string' && msg.assignedClientId) {
        this.clientId = msg.assignedClientId;
      }
      const joinedRoom = msg.room as LanRoomInfo;
      if (this.p2pMode === 'guest') {
        this.p2pGuestRoom = joinedRoom;
      }
      if (typeof msg.mySlot === 'number' && Number.isInteger(msg.mySlot) && msg.mySlot >= 0 && msg.mySlot <= 7) {
        this.p2pGuestMySlot = msg.mySlot as SlotIndex;
      } else if (this.p2pMode === 'guest') {
        this.p2pGuestMySlot = this.resolveSlotFromRoom(joinedRoom, null);
      }
      const hostCustom = msg.hostCustom as CarCustomization;
      this.p2pGuestHostCustom = hostCustom ? { ...hostCustom } : null;
      this.p2pGuestHostName = joinedRoom?.hostName || '';
      this.cb.onLobbyPartnerChange?.(this.getLobbyPartner());
      this.cb.onLobbyMembersChange?.(this.getLobbyMembers());
      this.cb.onRoomJoined?.(joinedRoom, hostCustom);
    } else if (type === 'guest_joined') {
      this.cb.onGuestJoined?.(
        String(msg.guestName || 'لاعب جديد'),
        msg.guestCustom as CarCustomization,
        msg.room as LanRoomInfo
      );
    } else if (type === 'guest_left') {
      this.cb.onGuestLeft?.(String(msg.name || ''));
    } else if (type === 'room_closed') {
      this.cb.onRoomClosed?.(String(msg.reason || 'closed'));
    } else if (type === 'room_error') {
      this.clearWsActionTimer();
      this.wsLastJoinRequest = null;
      const errText = String(msg.error || 'تعذر الانضمام للغرفة');
      this.rejectPendingCreateWaiters(errText);
      this.cb.onRoomError?.(errText);
    } else if (type === 'match_started') {
      const rawRoom = msg.room as LanRoomInfo;
      const matchIdStr =
        typeof msg.matchId === 'string' && msg.matchId
          ? msg.matchId
          : rawRoom?.activeMatchId || null;
      const startedRoom: LanRoomInfo = {
        ...rawRoom,
        ...(matchIdStr ? { activeMatchId: matchIdStr } : {}),
      };
      if (typeof msg.myClientId === 'string' && msg.myClientId) {
        this.clientId = msg.myClientId;
      }
      const slotVal: SlotIndex | null =
        typeof msg.mySlot === 'number' && Number.isInteger(msg.mySlot) && msg.mySlot >= 0 && msg.mySlot <= 7
          ? (msg.mySlot as SlotIndex)
          : this.resolveSlotFromRoom(startedRoom, null);
      if (this.p2pMode === 'guest') {
        this.p2pGuestMySlot = slotVal;
      }
      this.cb.onMatchStarted?.(
        startedRoom,
        String(msg.myClientId || this.getClientId()),
        slotVal
      );
    } else if (type === 'team_assigned') {
      const slotVal: SlotIndex | null =
        typeof msg.mySlot === 'number' && Number.isInteger(msg.mySlot) && msg.mySlot >= 0 && msg.mySlot <= 7
          ? (msg.mySlot as SlotIndex)
          : null;
      if (this.p2pMode === 'guest') {
        this.p2pGuestMySlot = slotVal;
      }
      this.cb.onTeamAssigned?.(
        slotVal,
        (msg.slots as LanSlotInfo[]) ?? [],
        msg.room as LanRoomInfo
      );
    } else if (type === 'roster_updated') {
      const updRoom = msg.room as LanRoomInfo;
      if (this.p2pMode === 'guest') {
        this.p2pGuestRoom = updRoom;
        this.p2pGuestMySlot = this.resolveSlotFromRoom(updRoom, this.p2pGuestMySlot);
        if (msg.hostCustom && typeof msg.hostCustom === 'object') {
          this.p2pGuestHostCustom = { ...(msg.hostCustom as CarCustomization) };
          this.p2pGuestHostName = updRoom?.hostName || this.p2pGuestHostName;
        }
        this.cb.onLobbyPartnerChange?.(this.getLobbyPartner());
        this.cb.onLobbyMembersChange?.(this.getLobbyMembers());
      }
      this.cb.onRosterUpdated?.(
        updRoom,
        (msg.slots as LanSlotInfo[]) ?? [],
        typeof msg.notice === 'string' ? msg.notice : undefined
      );
    } else if (type === 'returned_to_lobby') {
      const lobbyRoom = msg.room as LanRoomInfo;
      if (this.p2pMode === 'guest' && lobbyRoom) {
        this.p2pGuestRoom = lobbyRoom;
        this.p2pGuestMySlot = this.resolveSlotFromRoom(lobbyRoom, this.p2pGuestMySlot);
        this.cb.onLobbyPartnerChange?.(this.getLobbyPartner());
        this.cb.onLobbyMembersChange?.(this.getLobbyMembers());
      }
      if (lobbyRoom) {
        this.cb.onReturnedToLobby?.(lobbyRoom, msg.forceReturn === true);
      }
    } else if (type === 'quick_chat') {
      const team: 'blue' | 'orange' | 'spectate' =
        msg.team === 'blue' || msg.team === 'orange' ? msg.team : 'spectate';
      this.cb.onQuickChat?.({
        id: this.quickChatSeq++,
        senderName: String(msg.senderName || 'لاعب'),
        team,
        text: String(msg.text || ''),
      });
    } else if (type === 'room_friend_signal') {
      const fromSocialId = String(msg.fromSocialId || '');
      const fromName = String(msg.fromName || 'لاعب');
      if (fromSocialId) {
        this.cb.onRoomFriendSignal?.({
          kind: msg.kind === 'accept' ? 'accept' : 'request',
          fromSocialId,
          fromName,
          ...(typeof msg.targetSocialId === 'string' ? { targetSocialId: msg.targetSocialId } : {}),
        });
      }
    } else if (type === 'rematch_status') {
      this.cb.onRematchStatus?.(
        Array.isArray(msg.readyIds) ? (msg.readyIds as string[]) : [],
        Number(msg.totalHumans || 1)
      );
    } else if (type === 'guest_input') {
      const p = msg.payload as NetGuestInput;
      this.cb.onGuestInput?.(p);
      this.matchCb.onGuestInput?.(p);
    } else if (type === 'state_sync') {
      const p = msg.payload as NetStateSnapshot;
      this.cb.onStateSync?.(p);
      this.matchCb.onStateSync?.(p);
    } else if (type === 'match_event') {
      const p = msg.payload as NetEventMsg;
      this.cb.onMatchEvent?.(p);
      this.matchCb.onMatchEvent?.(p);
    }
  }

  // ==================== 100% Offline Hotspot / Wi-Fi Direct WebRTC P2P ====================

  private serializeP2PRoom(room: P2PHostRoomState): LanRoomInfo {
    for (const m of room.members.values()) {
      if (m.slotIndex !== null) {
        room.slots[m.slotIndex] = {
          slotIndex: m.slotIndex,
          team: m.slotIndex < 4 ? 'blue' : 'orange',
          playerId: m.id,
          ...(m.socialId ? { socialId: m.socialId } : {}),
          playerName: m.name,
          isBot: false,
          isHost: m.role === 'host',
          custom: { ...m.custom },
        };
      }
    }
    const guestNames = Array.from(room.members.values())
      .filter((m) => m.role === 'guest')
      .map((m) => m.name);
    return {
      code: room.code,
      name: room.name,
      hostName: room.hostName,
      guestName: guestNames.length > 0 ? guestNames.join('، ') : null,
      mapTheme: room.mapTheme,
      arenaLayout: room.arenaLayout,
      durationSec: room.durationSec,
      matchSize: room.matchSize,
      hasPassword: false,
      botFill: room.botFill,
      playerCount: room.members.size,
      maxPlayers: room.maxPlayers,
      status: room.status,
      createdAt: room.createdAt,
      slots: room.slots.map((s) => ({ ...s, custom: { ...s.custom } })),
      members: Array.from(room.members.values()).map((m) => ({
        clientId: m.id,
        ...(m.socialId ? { socialId: m.socialId } : {}),
        name: m.name,
        role: m.role,
        slotIndex: m.slotIndex,
        custom: { ...m.custom },
      })),
      hostIp: 'Offline Hotspot P2P',
      ...(room.isRankedMatch !== undefined ? { isRankedMatch: room.isRankedMatch } : {}),
      ...(room.activeMatchId ? { activeMatchId: room.activeMatchId } : {}),
    };
  }

  private releaseP2PMemberSlot(room: P2PHostRoomState, member: P2PHostMember) {
    if (member.slotIndex !== null) {
      const idx = member.slotIndex;
      room.slots[idx] = makeBotSlot(idx);
      member.slotIndex = null;
    }
  }

  private sendP2PChannel(ch: RTCDataChannel | null | undefined, payload: unknown): boolean {
    if (!ch || ch.readyState !== 'open') return false;
    try {
      ch.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  private broadcastP2PRoom(payload: unknown, exceptMemberId?: string) {
    const encoded = JSON.stringify(payload);
    for (const peer of this.p2pPeers.values()) {
      if (exceptMemberId && peer.memberId === exceptMemberId) continue;
      if (peer.ctrl.readyState === 'open') {
        try {
          peer.ctrl.send(encoded);
        } catch {
          // ignore transient channel send errors
        }
      }
    }
  }

  private sendP2PPingsNow() {
    const now = performance.now();
    if (this.p2pMode === 'guest') {
      this.sendP2PChannel(this.p2pGuestCtrl, { type: 'ping', t: now });
    } else if (this.p2pMode === 'host') {
      for (const peer of this.p2pPeers.values()) {
        if (peer.ctrl.readyState === 'open') {
          this.sendP2PChannel(peer.ctrl, { type: 'ping', t: now, pid: peer.memberId ?? peer.id });
        }
      }
    }
  }

  private startP2PPingLoop() {
    this.stopP2PPingLoop();
    this.rttSamples.length = 0;
    this.sendP2PPingsNow();
    this.p2pPingTimer = window.setInterval(() => {
      this.sendP2PPingsNow();
    }, 1000);
  }

  private stopP2PPingLoop() {
    if (this.p2pPingTimer !== null) {
      window.clearInterval(this.p2pPingTimer);
      this.p2pPingTimer = null;
    }
  }

  private stopGuestHelloRetry() {
    if (this.p2pGuestHelloRetryTimer !== null) {
      window.clearInterval(this.p2pGuestHelloRetryTimer);
      this.p2pGuestHelloRetryTimer = null;
    }
  }

  private clearGuestDisconnectTimer() {
    if (this.p2pGuestDisconnectTimer !== null) {
      window.clearTimeout(this.p2pGuestDisconnectTimer);
      this.p2pGuestDisconnectTimer = null;
    }
  }

  private closePeerChannelsAndPc(peer: P2PHostPeerConn) {
    try {
      peer.ctrl.onopen = null;
      peer.ctrl.onclose = null;
      peer.ctrl.onmessage = null;
      peer.ctrl.onerror = null;
      peer.ctrl.close();
    } catch { /* ignore */ }
    try {
      peer.sync.onopen = null;
      peer.sync.onclose = null;
      peer.sync.onmessage = null;
      peer.sync.onerror = null;
      peer.sync.close();
    } catch { /* ignore */ }
    try {
      peer.pc.onconnectionstatechange = null;
      peer.pc.oniceconnectionstatechange = null;
      peer.pc.ondatachannel = null;
      peer.pc.close();
    } catch { /* ignore */ }
  }

  private async flushHostPendingIce(peer: P2PHostPeerConn): Promise<void> {
    if (!peer.pc.remoteDescription || peer.pendingIceCandidates.length === 0) return;
    const queued = peer.pendingIceCandidates.splice(0, peer.pendingIceCandidates.length);
    for (const cand of queued) {
      try {
        await peer.pc.addIceCandidate(cand);
      } catch {
        // Ignore stale or duplicate ICE candidate
      }
    }
  }

  private async flushGuestPendingIce(): Promise<void> {
    const pc = this.p2pGuestPc;
    if (!pc || !pc.remoteDescription || this.p2pGuestPendingIce.length === 0) return;
    const queued = this.p2pGuestPendingIce.splice(0, this.p2pGuestPendingIce.length);
    for (const cand of queued) {
      try {
        await pc.addIceCandidate(cand);
      } catch {
        // Ignore stale or duplicate ICE candidate
      }
    }
  }

  private cleanupP2P() {
    this.stopP2PPingLoop();
    this.stopGuestHelloRetry();
    this.clearGuestDisconnectTimer();
    for (const kt of this.p2pPendingKickTimers) {
      window.clearTimeout(kt);
    }
    this.p2pPendingKickTimers.clear();
    if (this.p2pGuestCleanupSignaling) {
      try { this.p2pGuestCleanupSignaling(); } catch { /* ignore */ }
      this.p2pGuestCleanupSignaling = undefined;
    }
    this.p2pGuestPendingIce.length = 0;
    this.p2pGuestIceRestarted = false;
    this.p2pGuestIceRestartAttempts = 0;
    this.p2pGuestIceRestartInFlight = false;
    this.p2pGuestIsOnline = false;
    this.p2pGuestMakingOffer = false;
    this.p2pGuestRenegSeq = 0;
    this.p2pGuestSeenRenegKeys.clear();
    this.p2pGuestOnRenegotiate = undefined;
    this.p2pGuestLastJumpSeq = 0;
    for (const p of this.p2pPendingPeers.values()) {
      if (p.disconnectGraceTimer !== null) {
        window.clearTimeout(p.disconnectGraceTimer);
        p.disconnectGraceTimer = null;
      }
      if (p.cleanupSignaling) {
        try { p.cleanupSignaling(); } catch { /* ignore */ }
        p.cleanupSignaling = undefined;
      }
      p.seenRemoteRenegKeys.clear();
      p.pendingIceCandidates.length = 0;
      this.closePeerChannelsAndPc(p);
    }
    this.p2pPendingPeers.clear();
    for (const p of this.p2pPeers.values()) {
      if (p.disconnectGraceTimer !== null) {
        window.clearTimeout(p.disconnectGraceTimer);
        p.disconnectGraceTimer = null;
      }
      if (p.cleanupSignaling) {
        try { p.cleanupSignaling(); } catch { /* ignore */ }
        p.cleanupSignaling = undefined;
      }
      p.seenRemoteRenegKeys.clear();
      p.pendingIceCandidates.length = 0;
      this.closePeerChannelsAndPc(p);
    }
    this.p2pPeers.clear();
    this.p2pPeerPings.clear();
    this.p2pPeerPingEma.clear();
    if (this.p2pGuestCtrl) {
      try {
        this.p2pGuestCtrl.onopen = null;
        this.p2pGuestCtrl.onclose = null;
        this.p2pGuestCtrl.onmessage = null;
        this.p2pGuestCtrl.onerror = null;
        this.p2pGuestCtrl.close();
      } catch { /* ignore */ }
      this.p2pGuestCtrl = null;
    }
    if (this.p2pGuestSync) {
      try {
        this.p2pGuestSync.onopen = null;
        this.p2pGuestSync.onclose = null;
        this.p2pGuestSync.onmessage = null;
        this.p2pGuestSync.onerror = null;
        this.p2pGuestSync.close();
      } catch { /* ignore */ }
      this.p2pGuestSync = null;
    }
    if (this.p2pGuestPc) {
      try {
        this.p2pGuestPc.onconnectionstatechange = null;
        this.p2pGuestPc.oniceconnectionstatechange = null;
        this.p2pGuestPc.ondatachannel = null;
        this.p2pGuestPc.close();
      } catch { /* ignore */ }
      this.p2pGuestPc = null;
    }
    this.p2pHostRoom = null;
    this.p2pGuestHello = null;
    this.p2pGuestRoom = null;
    this.p2pGuestHostCustom = null;
    this.p2pGuestHostName = '';
    this.p2pGuestMySlot = null;
    this.p2pGuestJoined = false;
    this.p2pMode = 'none';
    if (!this.isWsConnected()) {
      this.connected = false;
      this.pingMs = 0;
      this.rttSamples.length = 0;
      this.endpointLabel = 'Hotspot P2P';
      this.clientId = '';
    } else {
      this.clientId = this.wsClientId;
      this.connected = true;
      this.endpointLabel = 'خادم الغرف السريع';
    }

    if (!this.disposed) {
      if (this.wsRole === 'none') {
        this.cb.onLobbyPartnerChange?.(null);
        this.cb.onLobbyMembersChange?.([]);
      }
      this.emitStatus();
    }
  }

  getLobbyMembers(): LobbyMemberInfo[] {
    if (this.wsRole !== 'none' && this.wsRoom) {
      const members = this.wsRoom.members;
      if (Array.isArray(members) && members.length > 0) {
        const selfId = this.getClientId();
        const selfSocial = this.mySocialId;
        const result: LobbyMemberInfo[] = [];
        for (const m of members) {
          if (selfId && m.clientId === selfId) continue;
          if (this.wsClientId && m.clientId === this.wsClientId) continue;
          if (selfSocial && m.socialId && m.socialId === selfSocial) continue;
          if (this.wsRole === 'host' && m.role === 'host') continue;
          if (!selfId && m.role === this.wsRole) continue;
          const slotMatch =
            m.slotIndex !== null
              ? this.wsRoom.slots.find((s) => s.slotIndex === m.slotIndex)
              : undefined;
          const fallbackCustom =
            m.custom ??
            slotMatch?.custom ??
            (m.role === 'host'
              ? (this.wsHostCustom ?? DEFAULT_SLOT_CUSTOMS[0])
              : (this.wsGuestPartner?.name === m.name ? this.wsGuestPartner.custom : DEFAULT_SLOT_CUSTOMS[4]));
          result.push({
            id: m.socialId || m.clientId,
            name: m.name,
            role: m.role,
            custom: { ...fallbackCustom },
          });
          if (result.length >= 7) break;
        }
        return result;
      }
      const partner = this.getLobbyPartner();
      return partner
        ? [
            {
              id: 'partner',
              name: partner.name,
              role: this.wsRole === 'host' ? 'guest' : 'host',
              custom: { ...partner.custom },
            },
          ]
        : [];
    }
    if (this.p2pMode === 'host' && this.p2pHostRoom) {
      const result: LobbyMemberInfo[] = [];
      for (const m of this.p2pHostRoom.members.values()) {
        if (m.role === 'host') continue;
        result.push({
          id: m.socialId || m.id,
          name: m.name,
          role: m.role,
          custom: { ...m.custom },
        });
        if (result.length >= 7) break;
      }
      return result;
    }
    if (this.p2pMode === 'guest' && this.p2pGuestJoined) {
      if (this.p2pGuestRoom && Array.isArray(this.p2pGuestRoom.members) && this.p2pGuestRoom.members.length > 0) {
        const selfId = this.getClientId();
        const selfSocial = this.mySocialId;
        const result: LobbyMemberInfo[] = [];
        for (const m of this.p2pGuestRoom.members) {
          if (selfId && m.clientId === selfId) continue;
          if (selfSocial && m.socialId && m.socialId === selfSocial) continue;
          const slotMatch =
            m.slotIndex !== null
              ? this.p2pGuestRoom.slots.find((s) => s.slotIndex === m.slotIndex)
              : undefined;
          const fallbackCustom =
            m.custom ??
            slotMatch?.custom ??
            (m.role === 'host'
              ? (this.p2pGuestHostCustom ?? DEFAULT_SLOT_CUSTOMS[0])
              : DEFAULT_SLOT_CUSTOMS[4]);
          result.push({
            id: m.socialId || m.clientId,
            name: m.name,
            role: m.role,
            custom: { ...fallbackCustom },
          });
          if (result.length >= 7) break;
        }
        return result;
      }
      const partner = this.getLobbyPartner();
      return partner
        ? [{ id: 'p2p-host', name: partner.name, role: 'host', custom: { ...partner.custom } }]
        : [];
    }
    return [];
  }

  ensureSquadCapacity(targetPlayerCount: number): MatchSizeId {
    const needed: MatchSizeId =
      targetPlayerCount <= 2
        ? '1v1'
        : targetPlayerCount <= 4
          ? '2v2'
          : targetPlayerCount <= 6
            ? '3v3'
            : '4v4';
    const neededMax = getTeamCap(needed) * 2;
    if (this.wsRole === 'host' && this.wsRoom && neededMax > this.wsRoom.maxPlayers) {
      this.wsRoom = { ...this.wsRoom, matchSize: needed, maxPlayers: neededMax };
      this.sendWs({ type: 'update_room_size', matchSize: needed });
    } else if (this.p2pMode === 'host' && this.p2pHostRoom && neededMax > this.p2pHostRoom.maxPlayers) {
      this.p2pHostRoom.matchSize = needed;
      this.p2pHostRoom.maxPlayers = neededMax;
      const ser = this.serializeP2PRoom(this.p2pHostRoom);
      this.broadcastP2PRoom({
        type: 'roster_updated',
        room: ser,
        slots: ser.slots,
        hostCustom: this.p2pHostRoom.host.custom,
      });
    }
    return needed;
  }

  getLobbyPartner(): { name: string; custom: CarCustomization } | null {
    if (this.wsRole === 'host' && this.wsRoom) {
      if (this.wsGuestPartner) {
        return { name: this.wsGuestPartner.name, custom: { ...this.wsGuestPartner.custom } };
      }
      const humanGuestSlot = this.wsRoom.slots.find((s) => !s.isBot && !s.isHost);
      if (humanGuestSlot) {
        return { name: humanGuestSlot.playerName, custom: { ...humanGuestSlot.custom } };
      }
      return null;
    }
    if (this.wsRole === 'guest' && this.wsRoom && this.wsHostCustom) {
      return { name: this.wsRoom.hostName || 'المضيف', custom: { ...this.wsHostCustom } };
    }
    if (this.p2pMode === 'host' && this.p2pHostRoom) {
      for (const m of this.p2pHostRoom.members.values()) {
        if (m.role === 'guest') {
          return { name: m.name, custom: { ...m.custom } };
        }
      }
      return null;
    }
    if (this.p2pMode === 'guest' && this.p2pGuestJoined && this.p2pGuestHostCustom) {
      return { name: this.p2pGuestHostName || 'المضيف', custom: { ...this.p2pGuestHostCustom } };
    }
    return null;
  }

  startP2PHostRoom(cfg: {
    code?: string;
    hostName: string;
    roomName: string;
    mapTheme: ArenaThemeId;
    arenaLayout?: ArenaLayoutId;
    durationSec: number;
    matchSize: MatchSizeId;
    botFill?: boolean;
    custom: CarCustomization;
  }): LanRoomInfo {
    if (this.wsRole !== 'none') {
      this.leaveRoom();
    }
    this.cleanupP2P();

    const cleanCode = normalizeRoomKey(cfg.code || '');
    const code = cleanCode.length >= 4 ? cleanCode : String(Math.floor(1000 + Math.random() * 9000));
    const hostId = 'p2p-host';
    const hostMember: P2PHostMember = {
      id: hostId,
      token: this.clientToken,
      ...(this.mySocialId ? { socialId: this.mySocialId } : {}),
      name: String(cfg.hostName || 'المضيف').slice(0, 20),
      role: 'host',
      custom: { ...cfg.custom },
      slotIndex: null,
      connected: true,
    };
    const members = new Map<string, P2PHostMember>();
    members.set(hostId, hostMember);

    const room: P2PHostRoomState = {
      code,
      name: String(cfg.roomName || `غرفة ${hostMember.name}`).slice(0, 30),
      hostName: hostMember.name,
      mapTheme: cfg.mapTheme,
      arenaLayout: cfg.arenaLayout ?? 'classic',
      durationSec: cfg.durationSec === 600 ? 600 : cfg.durationSec === 300 ? 300 : 180,
      matchSize: cfg.matchSize,
      maxPlayers: getTeamCap(cfg.matchSize) * 2,
      botFill: cfg.botFill !== false,
      status: 'waiting',
      createdAt: Date.now(),
      host: hostMember,
      members,
      slots: createInitialSlots(),
      rematchVotes: new Set(),
    };

    this.p2pMode = 'host';
    this.p2pHostRoom = room;
    this.clientId = hostId;
    this.connected = true;
    this.endpointLabel = 'Offline Hotspot P2P';
    this.pingMs = 0;

    const ser = this.serializeP2PRoom(room);
    this.cb.onStatusChange?.(true, [], 0, this.endpointLabel, hostId);
    this.cb.onRoomCreated?.(ser, []);
    this.startP2PPingLoop();
    return ser;
  }

  ensureHostLobbyRoom(cfg: {
    hostName: string;
    roomName: string;
    mapTheme: ArenaThemeId;
    arenaLayout?: ArenaLayoutId;
    durationSec: number;
    matchSize: MatchSizeId;
    botFill?: boolean;
    custom: CarCustomization;
  }): LanRoomInfo {
    if (this.p2pMode === 'host' && this.p2pHostRoom) {
      const room = this.p2pHostRoom;
      room.host.name = String(cfg.hostName || 'المضيف').slice(0, 20);
      room.hostName = room.host.name;
      room.host.custom = { ...cfg.custom };
      room.mapTheme = cfg.mapTheme;
      room.arenaLayout = cfg.arenaLayout ?? room.arenaLayout;
      room.durationSec = cfg.durationSec === 600 ? 600 : cfg.durationSec === 300 ? 300 : 180;
      room.matchSize = cfg.matchSize;
      room.maxPlayers = getTeamCap(cfg.matchSize) * 2;
      return this.serializeP2PRoom(room);
    }
    return this.startP2PHostRoom(cfg);
  }

  async createOnlineOffer(
    onIceCandidate?: (cand: RTCIceCandidateInit) => void,
    onRenegotiate?: (sig: { kind: 'offer' | 'answer'; sdp: string; seq: number }) => void
  ): Promise<{ offerSdp: string; peerId: string }> {
    if (this.p2pMode !== 'host' || !this.p2pHostRoom) {
      throw new Error('لم يتم تهيئة غرفة اللوبي');
    }
    const peerId = `p2p-g${++this.p2pPeerSeq}`;
    const pc = createOnlinePeerConnection();
    const ctrl = pc.createDataChannel('ctrl', { ordered: true });
    const sync = pc.createDataChannel('sync', { ordered: false, maxRetransmits: 0 });
    const peerConn: P2PHostPeerConn = {
      id: peerId,
      pc,
      ctrl,
      sync,
      memberId: null,
      pendingIceCandidates: [],
      disconnectGraceTimer: null,
      iceRestartAttempted: false,
      iceRestartAttempts: 0,
      isOnline: true,
      makingOffer: false,
      renegSeq: 0,
      seenRemoteRenegKeys: new Set(),
      onRenegotiate,
    };
    this.p2pPendingPeers.set(peerId, peerConn);
    this.wireHostPeerConn(peerConn);
    this.endpointLabel = 'Firebase WebRTC';

    pc.addEventListener('icecandidate', (ev) => {
      if (!ev.candidate) return;
      const cand = ev.candidate.toJSON();
      onIceCandidate?.(cand);
      if (peerConn.iceRestartAttempted && peerConn.ctrl.readyState === 'open') {
        this.sendP2PChannel(peerConn.ctrl, {
          type: 'p2p_reneg_ice',
          candidate: cand,
        });
      }
    });

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const localDesc = await gatherIceDescription(pc, 2300);
      return { offerSdp: localDesc.sdp, peerId };
    } catch (err) {
      this.p2pPendingPeers.delete(peerId);
      try { pc.close(); } catch { /* ignore */ }
      throw err instanceof Error ? err : new Error('تعذر بدء الاتصال المباشر');
    }
  }

  attachOnlineHostSignalingCleanup(peerId: string, cleanup: () => void): void {
    const peerConn = this.p2pPendingPeers.get(peerId) ?? this.p2pPeers.get(peerId);
    if (!peerConn) {
      try { cleanup(); } catch { /* ignore */ }
      return;
    }
    const prev = peerConn.cleanupSignaling;
    peerConn.cleanupSignaling = () => {
      if (prev) {
        try { prev(); } catch { /* ignore */ }
      }
      try { cleanup(); } catch { /* ignore */ }
    };
  }

  async completeOnlineAnswer(peerId: string, answerSdp: string): Promise<void> {
    const peerConn = this.p2pPendingPeers.get(peerId) ?? this.p2pPeers.get(peerId);
    if (!peerConn) return;
    if (peerConn.pc.signalingState === 'have-local-offer') {
      await peerConn.pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });
      await this.flushHostPendingIce(peerConn);
    }
  }

  async handleOnlineHostRenegotiate(peerId: string, signal: P2PRenegotiatePayload): Promise<void> {
    const peerConn = this.p2pPendingPeers.get(peerId) ?? this.p2pPeers.get(peerId);
    if (!peerConn) return;
    await this.processHostRenegotiateSignal(peerConn, signal);
  }

  private async triggerHostPeerIceRestart(peer: P2PHostPeerConn): Promise<boolean> {
    if (this.disposed || peer.pc.signalingState === 'closed' || peer.makingOffer) {
      return false;
    }
    if (peer.iceRestartAttempts >= 3) {
      return false;
    }
    if (!peer.isOnline && peer.ctrl.readyState !== 'open') {
      if (!peer.iceRestartAttempted && typeof peer.pc.restartIce === 'function') {
        peer.iceRestartAttempted = true;
        peer.iceRestartAttempts += 1;
        try {
          peer.pc.restartIce();
          return true;
        } catch {
          return false;
        }
      }
      return false;
    }
    peer.iceRestartAttempts += 1;
    peer.iceRestartAttempted = true;
    peer.makingOffer = true;
    try {
      if (typeof peer.pc.restartIce === 'function') {
        peer.pc.restartIce();
      }
      const offer = await peer.pc.createOffer({ iceRestart: true });
      if (this.disposed || (peer.pc.signalingState as string) === 'closed') return false;
      await peer.pc.setLocalDescription(offer);
      const sdp = peer.pc.localDescription?.sdp || offer.sdp;
      if (!sdp) return false;
      const seq = ++peer.renegSeq;
      let sent = false;
      if (peer.ctrl.readyState === 'open') {
        sent = this.sendP2PChannel(peer.ctrl, {
          type: 'p2p_reneg',
          kind: 'offer',
          sdp,
          seq,
          fromSide: 'host',
        }) || sent;
      }
      if (peer.onRenegotiate) {
        peer.onRenegotiate({ kind: 'offer', sdp, seq });
        sent = true;
      }
      return sent;
    } catch {
      return false;
    } finally {
      peer.makingOffer = false;
    }
  }

  private async processHostRenegotiateSignal(
    peer: P2PHostPeerConn,
    signal: P2PRenegotiatePayload
  ): Promise<void> {
    if (this.disposed || peer.pc.signalingState === 'closed' || !signal.sdp) return;
    const dedupKey = `${signal.kind}:${fnv1aHashStr(signal.sdp)}`;
    if (peer.seenRemoteRenegKeys.has(dedupKey)) return;
    peer.seenRemoteRenegKeys.add(dedupKey);
    if (peer.seenRemoteRenegKeys.size > 32) {
      const oldest = peer.seenRemoteRenegKeys.values().next().value;
      if (oldest !== undefined) peer.seenRemoteRenegKeys.delete(oldest);
    }

    try {
      if (signal.kind === 'offer') {
        // Host is impolite: drop guest offer on glare so host's own restart offer wins
        const decision = resolvePerfectNegotiationOffer(
          false,
          peer.makingOffer,
          peer.pc.signalingState
        );
        if (decision.action === 'ignore_offer') {
          return;
        }
        await peer.pc.setRemoteDescription({ type: 'offer', sdp: signal.sdp });
        await this.flushHostPendingIce(peer);
        const answer = await peer.pc.createAnswer();
        if (this.disposed || (peer.pc.signalingState as string) === 'closed') return;
        await peer.pc.setLocalDescription(answer);
        const ansSdp = peer.pc.localDescription?.sdp || answer.sdp;
        if (!ansSdp) return;
        const seq = ++peer.renegSeq;
        if (peer.ctrl.readyState === 'open') {
          this.sendP2PChannel(peer.ctrl, {
            type: 'p2p_reneg',
            kind: 'answer',
            sdp: ansSdp,
            seq,
            fromSide: 'host',
          });
        }
        peer.onRenegotiate?.({ kind: 'answer', sdp: ansSdp, seq });
      } else if (signal.kind === 'answer') {
        if (peer.pc.signalingState === 'have-local-offer') {
          await peer.pc.setRemoteDescription({ type: 'answer', sdp: signal.sdp });
          await this.flushHostPendingIce(peer);
        }
      }
    } catch {
      // Ignore transient negotiation race errors
    }
  }

  async addOnlineHostIceCandidate(peerId: string, candidate: RTCIceCandidateInit): Promise<void> {
    const peerConn = this.p2pPendingPeers.get(peerId) ?? this.p2pPeers.get(peerId);
    if (!peerConn) return;
    if (!peerConn.pc.remoteDescription) {
      if (peerConn.pendingIceCandidates.length < 64) {
        peerConn.pendingIceCandidates.push(candidate);
      }
      return;
    }
    try {
      await peerConn.pc.addIceCandidate(candidate);
    } catch {
      // Ignore late or duplicate ICE candidate
    }
  }

  async createP2POffer(): Promise<{ token: string; peerId: string }> {
    if (this.p2pMode !== 'host' || !this.p2pHostRoom) {
      throw new Error('أنشئ غرفة أوفلاين أولاً قبل توليد رمز الدعوة');
    }
    const room = this.p2pHostRoom;
    if (room.members.size >= room.maxPlayers) {
      throw new Error(`الغرفة ممتلئة (${room.members.size}/${room.maxPlayers})`);
    }

    // Prune stale unused offers so repeated QR refreshes never leak RTCPeerConnections
    const staleOffers = Array.from(this.p2pPendingPeers.values()).filter(
      (p) => !p.memberId && p.pc.signalingState === 'have-local-offer'
    );
    while (staleOffers.length > 1) {
      const oldest = staleOffers.shift();
      if (oldest) {
        this.p2pPendingPeers.delete(oldest.id);
        if (oldest.disconnectGraceTimer !== null) {
          window.clearTimeout(oldest.disconnectGraceTimer);
          oldest.disconnectGraceTimer = null;
        }
        oldest.pendingIceCandidates.length = 0;
        try { oldest.ctrl.close(); } catch { /* ignore */ }
        try { oldest.sync.close(); } catch { /* ignore */ }
        try { oldest.pc.close(); } catch { /* ignore */ }
      }
    }

    const peerId = `p2p-g${++this.p2pPeerSeq}`;
    const pc = createOfflinePeerConnection();
    const ctrl = pc.createDataChannel('ctrl', { ordered: true });
    const sync = pc.createDataChannel('sync', { ordered: false, maxRetransmits: 0 });
    const peerConn: P2PHostPeerConn = {
      id: peerId,
      pc,
      ctrl,
      sync,
      memberId: null,
      pendingIceCandidates: [],
      disconnectGraceTimer: null,
      iceRestartAttempted: false,
      iceRestartAttempts: 0,
      isOnline: false,
      makingOffer: false,
      renegSeq: 0,
      seenRemoteRenegKeys: new Set(),
    };
    this.p2pPendingPeers.set(peerId, peerConn);
    this.wireHostPeerConn(peerConn);

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const localDesc = await gatherIceDescription(pc, 1500, true);
      const token = await encodeP2PToken({
        t: 'o',
        s: localDesc.sdp,
        p: peerId,
        c: room.code,
        n: room.name,
        h: room.hostName,
      });
      return { token, peerId };
    } catch (err) {
      this.p2pPendingPeers.delete(peerId);
      try { pc.close(); } catch { /* ignore */ }
      throw err instanceof Error ? err : new Error('تعذر توليد رمز دعوة P2P');
    }
  }

  async completeP2PAnswer(answerToken: string): Promise<void> {
    if (this.p2pMode !== 'host' || !this.p2pHostRoom) {
      throw new Error('لا توجد غرفة P2P نشطة');
    }
    const decoded = await decodeP2PToken(answerToken);
    let peerConn = decoded.p ? this.p2pPendingPeers.get(decoded.p) : undefined;
    if (!peerConn) {
      for (const candidate of Array.from(this.p2pPendingPeers.values()).reverse()) {
        if (candidate.pc.signalingState === 'have-local-offer') {
          peerConn = candidate;
          break;
        }
      }
    }
    if (!peerConn) {
      throw new Error('لم يتم العثور على دعوة مطابقة — انسخ كود غرفة جديداً ثم أعد المحاولة');
    }
    if (peerConn.pc.signalingState !== 'have-local-offer') {
      throw new Error('تم استخدام كود الغرفة هذا مسبقاً — ولّد كوداً جديداً');
    }

    await peerConn.pc.setRemoteDescription({ type: 'answer', sdp: decoded.s });
    await this.flushHostPendingIce(peerConn);

    if (peerConn.ctrl.readyState !== 'open' || !peerConn.memberId) {
      await new Promise<void>((resolve, reject) => {
        let done = false;
        let pollTimer: number | null = null;
        const cleanupListeners = () => {
          window.clearTimeout(timer);
          if (pollTimer !== null) {
            window.clearInterval(pollTimer);
            pollTimer = null;
          }
          peerConn?.ctrl.removeEventListener('open', checkReady);
          peerConn?.pc.removeEventListener('connectionstatechange', onConnChange);
          peerConn?.pc.removeEventListener('iceconnectionstatechange', onConnChange);
        };
        const finishResolve = () => {
          if (done) return;
          done = true;
          cleanupListeners();
          resolve();
        };
        const finishReject = (message: string) => {
          if (done) return;
          done = true;
          cleanupListeners();
          reject(new Error(message));
        };
        const timer = window.setTimeout(() => {
          finishReject(
            'لم يكتمل الاتصال المباشر بالهاتف الثاني. تأكد أن الهاتفين على نفس الشبكة أو الإنترنت وأن شاشة الضيف مفتوحة على باركود الرد، أو استخدم اللعب بكود 4 أرقام.'
          );
        }, 15000);

        const checkReady = () => {
          if (done || !peerConn) return;
          if (peerConn.ctrl.readyState === 'open' && peerConn.memberId !== null) {
            finishResolve();
          }
        };

        const onConnChange = () => {
          if (done || !peerConn) return;
          if (peerConn.pc.connectionState === 'failed' || peerConn.pc.iceConnectionState === 'failed') {
            finishReject(
              'فشل الاتصال المباشر — تأكد أن الجهازين على نفس نقطة الاتصال (Hotspot) بدون عزل عملاء أو فعّل الإنترنت للربط.'
            );
          }
        };

        pollTimer = window.setInterval(checkReady, 80);
        peerConn?.ctrl.addEventListener('open', checkReady);
        peerConn?.pc.addEventListener('connectionstatechange', onConnChange);
        peerConn?.pc.addEventListener('iceconnectionstatechange', onConnChange);
        checkReady();
      });
    }
  }

  private wireHostPeerConn(peer: P2PHostPeerConn) {
    const clearPeerGraceTimer = () => {
      if (peer.disconnectGraceTimer !== null) {
        window.clearTimeout(peer.disconnectGraceTimer);
        peer.disconnectGraceTimer = null;
      }
    };

    let peerDisconnected = false;
    const handleGuestDisconnect = () => {
      if (peerDisconnected) return;
      peerDisconnected = true;
      clearPeerGraceTimer();
      this.p2pPendingPeers.delete(peer.id);
      if (peer.cleanupSignaling) {
        try { peer.cleanupSignaling(); } catch { /* ignore */ }
        peer.cleanupSignaling = undefined;
      }
      peer.seenRemoteRenegKeys.clear();
      peer.pendingIceCandidates.length = 0;
      this.closePeerChannelsAndPc(peer);
      const room = this.p2pHostRoom;
      if (!peer.memberId || !room) return;
      const member = room.members.get(peer.memberId);
      const guestName = member?.name || '';
      this.p2pPeerPings.delete(peer.memberId);
      this.p2pPeerPingEma.delete(peer.memberId);
      if (member) {
        this.releaseP2PMemberSlot(room, member);
        room.members.delete(member.id);
        room.rematchVotes.delete(member.token);
        room.rematchVotes.delete(member.id);
      }
      this.p2pPeers.delete(peer.id);
      peer.memberId = null;

      if (this.disposed) return;
      const ser = this.serializeP2PRoom(room);
      this.cb.onGuestLeft?.(guestName);
      this.cb.onLobbyPartnerChange?.(this.getLobbyPartner());
      this.cb.onLobbyMembersChange?.(this.getLobbyMembers());
      this.cb.onRosterUpdated?.(
        ser,
        ser.slots,
        guestName ? `غادر ${guestName} الغرفة` : undefined
      );
      this.broadcastP2PRoom({
        type: 'roster_updated',
        room: ser,
        slots: ser.slots,
        hostCustom: room.host.custom,
        notice: guestName ? `غادر ${guestName} الغرفة` : undefined,
      });
    };

    const handleMsg = (raw: string) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        return;
      }
      const type = String(msg.type || '');
      const room = this.p2pHostRoom;
      if (!room) return;

      if (type === 'ping') {
        this.sendP2PChannel(peer.ctrl, { type: 'pong', t: msg.t, pid: msg.pid });
        return;
      }
      if (type === 'pong') {
        this.handleInboundMessage({ ...msg, pid: msg.pid ?? peer.memberId ?? peer.id });
        return;
      }
      if (type === 'p2p_reneg') {
        void this.processHostRenegotiateSignal(peer, {
          kind: msg.kind === 'answer' ? 'answer' : 'offer',
          sdp: typeof msg.sdp === 'string' ? msg.sdp : '',
          seq: typeof msg.seq === 'number' ? msg.seq : undefined,
        });
        return;
      }
      if (type === 'p2p_reneg_ice' && msg.candidate && typeof msg.candidate === 'object') {
        void this.addOnlineHostIceCandidate(peer.id, msg.candidate as RTCIceCandidateInit);
        return;
      }
      if (type === 'p2p_reneg_request') {
        void this.triggerHostPeerIceRestart(peer);
        return;
      }
      if (type === 'p2p_bye') {
        handleGuestDisconnect();
        try { peer.pc.close(); } catch { /* ignore */ }
        return;
      }

      if (type === 'p2p_hello') {
        const guestId = peer.id;
        const guestName = String(msg.guestName || 'لاعب').slice(0, 20);
        const custom = (msg.custom as CarCustomization) ?? { ...(DEFAULT_SLOT_CUSTOMS[0]) };

        if (peer.memberId && room.members.has(peer.memberId)) {
          const ser = this.serializeP2PRoom(room);
          this.sendP2PChannel(peer.ctrl, {
            type: 'room_joined',
            room: ser,
            hostCustom: room.host.custom,
            assignedClientId: peer.memberId,
            mySlot: room.members.get(peer.memberId)?.slotIndex ?? null,
          });
          return;
        }
        if (room.members.size >= room.maxPlayers) {
          this.sendP2PChannel(peer.ctrl, {
            type: 'room_error',
            error: `الغرفة ممتلئة (${room.members.size}/${room.maxPlayers})`,
          });
          return;
        }

        let assignedSlot: SlotIndex | null = null;
        for (const [_, m] of room.members.entries()) {
          if (m.token === String(msg.clientToken || '')) {
            assignedSlot = m.slotIndex;
            break;
          }
        }

        const guestSocialId =
          typeof msg.socialId === 'string' && /^[1-9]\d{5}$/.test(msg.socialId)
            ? msg.socialId
            : undefined;
        if (assignedSlot !== null) {
          room.slots[assignedSlot] = {
            slotIndex: assignedSlot,
            team: assignedSlot < 4 ? 'blue' : 'orange',
            playerId: guestId,
            ...(guestSocialId ? { socialId: guestSocialId } : {}),
            playerName: guestName,
            isBot: false,
            isHost: false,
            custom: { ...custom },
          };
        }

        const member: P2PHostMember = {
          id: guestId,
          token: String(msg.clientToken || guestId).slice(0, 32),
          ...(guestSocialId ? { socialId: guestSocialId } : {}),
          name: guestName,
          role: 'guest',
          custom,
          slotIndex: assignedSlot,
          connected: true,
        };
        room.members.set(guestId, member);
        peer.memberId = guestId;
        this.p2pPendingPeers.delete(peer.id);
        this.p2pPeers.set(peer.id, peer);

        const ser = this.serializeP2PRoom(room);
        this.sendP2PChannel(peer.ctrl, {
          type: 'room_joined',
          room: ser,
          hostCustom: room.host.custom,
          assignedClientId: guestId,
          mySlot: assignedSlot,
        });
        const wasPlayingBeforeGuestJoin = room.status === 'playing';
        this.cb.onGuestJoined?.(guestName, custom, ser);
        this.cb.onLobbyPartnerChange?.(this.getLobbyPartner());
        this.cb.onLobbyMembersChange?.(this.getLobbyMembers());
        this.cb.onRosterUpdated?.(ser, ser.slots, `دخل ${guestName} الغرفة`);
        this.broadcastP2PRoom(
          {
            type: 'roster_updated',
            room: ser,
            slots: ser.slots,
            hostCustom: room.host.custom,
            notice: `دخل ${guestName} الغرفة`,
          },
          guestId
        );
        if (wasPlayingBeforeGuestJoin && room.status === 'playing') {
          this.sendP2PChannel(peer.ctrl, {
            type: 'match_started',
            room: ser,
            myClientId: guestId,
            mySlot: member.slotIndex,
          });
        }
        return;
      }

      const memberId = peer.memberId;
      if (!memberId) return;
      const member = room.members.get(memberId);
      if (!member) return;

      if (type === 'guest_input') {
        if (member.slotIndex === null) return;
        const payload = (msg.payload as NetGuestInput) ?? ({} as NetGuestInput);
        payload.slotIndex = member.slotIndex;
        this.cb.onGuestInput?.(payload);
        this.matchCb.onGuestInput?.(payload);
        return;
      }

      if (type === 'select_team') {
        const choice: LanTeamChoice =
          msg.team === 'blue' || msg.team === 'orange' ? msg.team : 'spectate';
        if (msg.custom && typeof msg.custom === 'object') {
          member.custom = { ...(msg.custom as CarCustomization) };
        }
        if (typeof msg.playerName === 'string' && msg.playerName.trim()) {
          member.name = msg.playerName.trim().slice(0, 20);
        }
        const err = this.applyHostTeamChoice(room, member, choice);
        if (err) {
          this.sendP2PChannel(peer.ctrl, { type: 'room_error', error: err });
          return;
        }
        const ser = this.serializeP2PRoom(room);
        const teamAr =
          choice === 'blue' ? 'الفريق الأزرق' : choice === 'orange' ? 'الفريق البرتقالي' : 'المشاهدة';
        this.sendP2PChannel(peer.ctrl, {
          type: 'team_assigned',
          mySlot: member.slotIndex,
          slots: ser.slots,
          room: ser,
        });
        const notice = `انضم ${member.name} إلى ${teamAr}`;
        this.cb.onLobbyPartnerChange?.(this.getLobbyPartner());
        this.cb.onLobbyMembersChange?.(this.getLobbyMembers());
        this.cb.onRosterUpdated?.(ser, ser.slots, notice);
        this.broadcastP2PRoom({
          type: 'roster_updated',
          room: ser,
          slots: ser.slots,
          hostCustom: room.host.custom,
          notice,
        });
        if (room.rematchVotes.size > 0) {
          this.processP2PRematchVote();
        }
        return;
      }

      if (type === 'update_custom') {
        if (!msg.custom || typeof msg.custom !== 'object') return;
        member.custom = { ...(msg.custom as CarCustomization) };
        if (typeof msg.playerName === 'string' && msg.playerName.trim()) {
          member.name = msg.playerName.trim().slice(0, 20);
        }
        if (member.slotIndex !== null) {
          room.slots[member.slotIndex].custom = { ...member.custom };
          room.slots[member.slotIndex].playerName = member.name;
        }
        const ser = this.serializeP2PRoom(room);
        this.cb.onLobbyPartnerChange?.(this.getLobbyPartner());
        this.cb.onRosterUpdated?.(ser, ser.slots);
        this.broadcastP2PRoom({
          type: 'roster_updated',
          room: ser,
          slots: ser.slots,
          hostCustom: room.host.custom,
        });
        return;
      }

      if (type === 'quick_chat') {
        const text = String(msg.text || '').trim().slice(0, 80);
        if (!text) return;
        const team: LanTeamChoice =
          member.slotIndex === null ? 'spectate' : member.slotIndex < 4 ? 'blue' : 'orange';
        this.handleInboundMessage({ type: 'quick_chat', senderName: member.name, team, text });
        this.broadcastP2PRoom({ type: 'quick_chat', senderName: member.name, team, text });
        return;
      }

      if (type === 'room_friend_signal') {
        const targetSocialId = typeof msg.targetSocialId === 'string' ? msg.targetSocialId : '';
        const fromSocialId =
          typeof msg.fromSocialId === 'string' && msg.fromSocialId ? msg.fromSocialId : member.socialId || '';
        const fromName = String(msg.fromName || member.name).slice(0, 20);
        if (!fromSocialId) return;
        const payload: Record<string, unknown> = {
          type: 'room_friend_signal',
          kind: msg.kind === 'accept' ? 'accept' : 'request',
          fromSocialId,
          fromName,
          targetSocialId,
        };
        if (!targetSocialId || targetSocialId === room.host.socialId) {
          this.handleInboundMessage(payload);
        }
        for (const pPeer of this.p2pPeers.values()) {
          const m = pPeer.memberId ? room.members.get(pPeer.memberId) : null;
          if (m && m.id !== member.id && (!targetSocialId || m.socialId === targetSocialId)) {
            this.sendP2PChannel(pPeer.ctrl, payload);
          }
        }
        return;
      }

      if (type === 'rematch_vote') {
        this.processP2PRematchVote(member.id);
      }
    };

    peer.ctrl.onmessage = (ev) => handleMsg(String(ev.data));
    peer.sync.onmessage = (ev) => handleMsg(String(ev.data));
    peer.ctrl.onclose = handleGuestDisconnect;
    const scheduleHostIceRecovery = (delayBeforeRestartMs: number) => {
      if (peer.disconnectGraceTimer !== null || this.disposed) return;
      peer.disconnectGraceTimer = window.setTimeout(() => {
        peer.disconnectGraceTimer = null;
        if (this.disposed || peer.pc.signalingState === 'closed') return;
        const curCs = peer.pc.connectionState;
        const curIcs = peer.pc.iceConnectionState;
        if (curCs === 'connected' || curIcs === 'connected' || curIcs === 'completed') return;
        void this.triggerHostPeerIceRestart(peer).then((restarted) => {
          if (this.disposed || peer.pc.signalingState === 'closed') return;
          if (restarted) {
            peer.disconnectGraceTimer = window.setTimeout(() => {
              peer.disconnectGraceTimer = null;
              const finalCs = peer.pc.connectionState;
              const finalIcs = peer.pc.iceConnectionState;
              if (finalCs !== 'connected' && finalIcs !== 'connected' && finalIcs !== 'completed') {
                handleGuestDisconnect();
              }
            }, 8500);
          } else {
            handleGuestDisconnect();
          }
        });
      }, delayBeforeRestartMs);
    };

    const handleHostConnState = () => {
      const cs = peer.pc.connectionState;
      const ics = peer.pc.iceConnectionState;
      if (cs === 'connected' || ics === 'connected' || ics === 'completed') {
        clearPeerGraceTimer();
        peer.iceRestartAttempted = false;
        peer.iceRestartAttempts = 0;
        return;
      }
      if (cs === 'closed' || ics === 'closed') {
        handleGuestDisconnect();
        return;
      }
      if (cs === 'failed' || ics === 'failed') {
        if (
          peer.memberId &&
          peer.iceRestartAttempts === 0 &&
          (peer.onRenegotiate || peer.ctrl.readyState === 'open')
        ) {
          scheduleHostIceRecovery(0);
          return;
        }
        handleGuestDisconnect();
        return;
      }
      if (cs === 'disconnected' || ics === 'disconnected') {
        scheduleHostIceRecovery(2800);
      }
    };
    peer.pc.onconnectionstatechange = handleHostConnState;
    peer.pc.oniceconnectionstatechange = handleHostConnState;
  }

  private applyHostTeamChoice(
    room: P2PHostRoomState,
    member: P2PHostMember,
    choice: LanTeamChoice
  ): string | null {
    if (choice === 'spectate') {
      this.releaseP2PMemberSlot(room, member);
      return null;
    }
    const teamCap = getTeamCap(room.matchSize);
    const candidates: SlotIndex[] =
      choice === 'blue'
        ? ([0, 1, 2, 3].slice(0, teamCap) as SlotIndex[])
        : ([4, 5, 6, 7].slice(0, teamCap) as SlotIndex[]);

    if (member.slotIndex !== null && candidates.includes(member.slotIndex)) {
      const slot = room.slots[member.slotIndex];
      slot.playerName = member.name;
      if (member.socialId) slot.socialId = member.socialId;
      slot.custom = { ...member.custom };
      return null;
    }
    const freeSlotIdx = candidates.find(
      (idx) => room.slots[idx].isBot || room.slots[idx].playerId === null
    );
    if (freeSlotIdx === undefined) {
      return choice === 'blue'
        ? 'الفريق الأزرق ممتلئ بالكامل الآن!'
        : 'الفريق البرتقالي ممتلئ بالكامل الآن!';
    }
    this.releaseP2PMemberSlot(room, member);
    member.slotIndex = freeSlotIdx;
    room.slots[freeSlotIdx] = {
      slotIndex: freeSlotIdx,
      team: choice,
      playerId: member.id,
      ...(member.socialId ? { socialId: member.socialId } : {}),
      playerName: member.name,
      isBot: false,
      isHost: member.role === 'host',
      custom: { ...member.custom },
    };
    return null;
  }

  private processP2PRematchVote(memberId?: string) {
    const room = this.p2pHostRoom;
    if (!room) return;
    if (memberId) {
      const voter = room.members.get(memberId);
      if (voter) {
        room.rematchVotes.add(voter.token);
      }
    }
    const activePlayers = Array.from(room.members.values()).filter(
      (m) => m.connected && m.slotIndex !== null
    );
    const eligible =
      activePlayers.length > 0
        ? activePlayers
        : Array.from(room.members.values()).filter((m) => m.connected);
    const eligibleTokens = new Set(eligible.map((m) => m.token));
    for (const tok of Array.from(room.rematchVotes)) {
      if (!eligibleTokens.has(tok)) room.rematchVotes.delete(tok);
    }
    const readyMembers = eligible.filter((m) => room.rematchVotes.has(m.token));
    const readyIds = readyMembers.map((m) => m.id);
    const totalHumans = Math.max(1, eligible.length);
    this.cb.onRematchStatus?.(readyIds, totalHumans);
    this.broadcastP2PRoom({ type: 'rematch_status', readyIds, totalHumans });

    if (readyMembers.length >= totalHumans) {
      room.rematchVotes.clear();
      room.status = 'playing';
      const ser = this.serializeP2PRoom(room);
      this.cb.onMatchStarted?.(ser, room.host.id, room.host.slotIndex);
      for (const peer of this.p2pPeers.values()) {
        const m = peer.memberId ? room.members.get(peer.memberId) : null;
        if (m) {
          this.sendP2PChannel(peer.ctrl, {
            type: 'match_started',
            room: ser,
            myClientId: m.id,
            mySlot: m.slotIndex,
          });
        }
      }
    }
  }

  async acceptP2POfferAndCreateAnswer(
    offerToken: string,
    guestName: string,
    custom: CarCustomization
  ): Promise<string> {
    const decoded = await decodeP2PToken(offerToken);
    if (this.wsRole !== 'none') {
      this.leaveRoom();
    }
    this.cleanupP2P();

    const pc = createOfflinePeerConnection();
    this.p2pMode = 'guest';
    this.p2pGuestPc = pc;
    this.p2pGuestHello = {
      guestName: String(guestName || 'لاعب 2').slice(0, 20),
      custom: { ...custom },
    };
    this.p2pGuestJoined = false;
    this.p2pGuestMySlot = null;

    const sendHello = () => {
      if (!this.p2pGuestCtrl || this.p2pGuestCtrl.readyState !== 'open' || !this.p2pGuestHello) return;
      this.sendP2PChannel(this.p2pGuestCtrl, {
        type: 'p2p_hello',
        guestName: this.p2pGuestHello.guestName,
        custom: this.p2pGuestHello.custom,
        clientToken: this.clientToken,
        ...(this.mySocialId ? { socialId: this.mySocialId } : {}),
      });
    };

    const handleHostMessage = (raw: string) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        return;
      }
      const type = String(msg.type || '');
      if (type === 'ping') {
        this.sendP2PChannel(this.p2pGuestCtrl, { type: 'pong', t: msg.t });
        return;
      }
      if (type === 'p2p_reneg') {
        void this.processGuestRenegotiateSignal(pc, {
          kind: msg.kind === 'answer' ? 'answer' : 'offer',
          sdp: typeof msg.sdp === 'string' ? msg.sdp : '',
          seq: typeof msg.seq === 'number' ? msg.seq : undefined,
        });
        return;
      }
      if (type === 'p2p_reneg_ice' && msg.candidate && typeof msg.candidate === 'object') {
        void this.addGuestOnlineIceCandidate(msg.candidate as RTCIceCandidateInit);
        return;
      }
      if (type === 'room_joined') {
        this.p2pGuestJoined = true;
        stopHelloRetry();
        this.connected = true;
        this.endpointLabel = 'Offline Hotspot P2P';
        if (typeof msg.assignedClientId === 'string') {
          this.clientId = msg.assignedClientId;
        }
        this.cb.onStatusChange?.(true, [], this.pingMs, this.endpointLabel, this.clientId);
        this.startP2PPingLoop();
      }
      if (type === 'room_closed') {
        if (this.disposed || this.p2pGuestPc !== pc) return;
        stopHelloRetry();
        this.cleanupP2P();
        this.cb.onRoomClosed?.(String(msg.reason || 'closed'));
        return;
      }
      this.handleInboundMessage(msg);
    };

    const stopHelloRetry = () => {
      this.stopGuestHelloRetry();
    };
    const startHelloHandshake = () => {
      sendHello();
      stopHelloRetry();
      let tries = 0;
      this.p2pGuestHelloRetryTimer = window.setInterval(() => {
        tries += 1;
        if (
          this.disposed ||
          this.p2pMode !== 'guest' ||
          this.p2pGuestPc !== pc ||
          this.p2pGuestJoined ||
          tries > 10
        ) {
          stopHelloRetry();
          return;
        }
        sendHello();
      }, 600);
    };

    pc.ondatachannel = (ev) => {
      const ch = ev.channel;
      if (ch.label === 'sync') {
        this.p2pGuestSync = ch;
        ch.onmessage = (m) => handleHostMessage(String(m.data));
      } else {
        this.p2pGuestCtrl = ch;
        ch.onmessage = (m) => handleHostMessage(String(m.data));
        ch.onopen = () => {
          startHelloHandshake();
        };
        ch.onclose = () => {
          if (this.disposed || this.p2pGuestPc !== pc) return;
          stopHelloRetry();
          if (this.p2pMode === 'guest' && this.p2pGuestJoined) {
            this.cleanupP2P();
            this.cb.onRoomClosed?.('host_disconnected');
          }
        };
        if (ch.readyState === 'open') {
          startHelloHandshake();
        }
      }
    };

    pc.addEventListener('icecandidate', (ev) => {
      if (!ev.candidate) return;
      if (
        (this.p2pGuestIceRestartInFlight || this.p2pGuestIceRestartAttempts > 0) &&
        this.p2pGuestCtrl?.readyState === 'open'
      ) {
        this.sendP2PChannel(this.p2pGuestCtrl, {
          type: 'p2p_reneg_ice',
          candidate: ev.candidate.toJSON(),
        });
      }
    });

    const failOfflineGuest = () => {
      stopHelloRetry();
      if (this.p2pMode === 'guest') {
        const wasJoined = this.p2pGuestJoined;
        this.cleanupP2P();
        if (wasJoined) {
          this.cb.onRoomClosed?.('connection_lost');
        } else {
          this.cb.onRoomError?.('فشل الاتصال المباشر مع المضيف — تأكد أن الهاتفين على نفس نقطة الاتصال / الواي فاي');
        }
      }
    };

    const handleGuestConnState = () => {
      if (this.p2pGuestPc !== pc) return;
      const cs = pc.connectionState;
      const ics = pc.iceConnectionState;
      if (cs === 'connected' || ics === 'connected' || ics === 'completed') {
        this.clearGuestDisconnectTimer();
        this.p2pGuestIceRestarted = false;
        this.p2pGuestIceRestartAttempts = 0;
        this.p2pGuestIceRestartInFlight = false;
        return;
      }
      if (cs === 'failed' || cs === 'closed' || ics === 'failed' || ics === 'closed') {
        failOfflineGuest();
        return;
      }
      if (cs === 'disconnected' || ics === 'disconnected') {
        if (this.p2pGuestDisconnectTimer === null && !this.disposed) {
          this.p2pGuestDisconnectTimer = window.setTimeout(() => {
            this.p2pGuestDisconnectTimer = null;
            if (this.disposed || this.p2pGuestPc !== pc || pc.signalingState === 'closed') return;
            const curCs = pc.connectionState;
            const curIcs = pc.iceConnectionState;
            if (curCs === 'connected' || curIcs === 'connected' || curIcs === 'completed') return;
            void this.triggerGuestIceRestart(pc).then((restarted) => {
              if (this.disposed || this.p2pGuestPc !== pc || pc.signalingState === 'closed') return;
              if (restarted) {
                this.p2pGuestDisconnectTimer = window.setTimeout(() => {
                  this.p2pGuestDisconnectTimer = null;
                  if (this.p2pGuestPc !== pc) return;
                  const finalCs = pc.connectionState;
                  const finalIcs = pc.iceConnectionState;
                  if (finalCs !== 'connected' && finalIcs !== 'connected' && finalIcs !== 'completed') {
                    failOfflineGuest();
                  }
                }, 7000);
              } else {
                failOfflineGuest();
              }
            });
          }, 3000);
        }
      }
    };
    pc.onconnectionstatechange = handleGuestConnState;
    pc.oniceconnectionstatechange = handleGuestConnState;

    try {
      await pc.setRemoteDescription({ type: 'offer', sdp: decoded.s });
      await this.flushGuestPendingIce();
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      const localDesc = await gatherIceDescription(pc, 1500, true);
      return await encodeP2PToken({
        t: 'a',
        s: localDesc.sdp,
        p: decoded.p,
      });
    } catch (err) {
      stopHelloRetry();
      this.cleanupP2P();
      throw err instanceof Error ? err : new Error('تعذر توليد رمز القبول P2P');
    }
  }

  async acceptOnlineOfferAndCreateAnswer(
    offerSdp: string,
    guestName: string,
    custom: CarCustomization,
    onIceCandidate?: (cand: RTCIceCandidateInit) => void,
    onRenegotiate?: (sig: { kind: 'offer' | 'answer'; sdp: string; seq: number }) => void
  ): Promise<string> {
    if (this.wsRole !== 'none') {
      this.leaveRoom();
    }
    this.cleanupP2P();

    const pc = createOnlinePeerConnection();
    this.p2pMode = 'guest';
    this.p2pGuestPc = pc;
    this.p2pGuestIsOnline = true;
    this.p2pGuestOnRenegotiate = onRenegotiate;
    this.p2pGuestHello = {
      guestName: String(guestName || 'لاعب 2').slice(0, 20),
      custom: { ...custom },
    };
    this.p2pGuestJoined = false;
    this.p2pGuestMySlot = null;

    pc.addEventListener('icecandidate', (ev) => {
      if (!ev.candidate) return;
      const cand = ev.candidate.toJSON();
      onIceCandidate?.(cand);
      if (
        (this.p2pGuestIceRestartInFlight || this.p2pGuestIceRestartAttempts > 0) &&
        this.p2pGuestCtrl?.readyState === 'open'
      ) {
        this.sendP2PChannel(this.p2pGuestCtrl, {
          type: 'p2p_reneg_ice',
          candidate: cand,
        });
      }
    });

    const sendHello = () => {
      if (!this.p2pGuestCtrl || this.p2pGuestCtrl.readyState !== 'open' || !this.p2pGuestHello) return;
      this.sendP2PChannel(this.p2pGuestCtrl, {
        type: 'p2p_hello',
        guestName: this.p2pGuestHello.guestName,
        custom: this.p2pGuestHello.custom,
        clientToken: this.clientToken,
        ...(this.mySocialId ? { socialId: this.mySocialId } : {}),
      });
    };

    const stopHelloRetry = () => {
      this.stopGuestHelloRetry();
    };
    const startHelloHandshake = () => {
      sendHello();
      stopHelloRetry();
      let tries = 0;
      this.p2pGuestHelloRetryTimer = window.setInterval(() => {
        tries += 1;
        if (
          this.disposed ||
          this.p2pMode !== 'guest' ||
          this.p2pGuestPc !== pc ||
          this.p2pGuestJoined ||
          tries > 10
        ) {
          stopHelloRetry();
          return;
        }
        sendHello();
      }, 600);
    };

    const handleHostMessage = (raw: string) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        return;
      }
      const type = String(msg.type || '');
      if (type === 'ping') {
        this.sendP2PChannel(this.p2pGuestCtrl, { type: 'pong', t: msg.t });
        return;
      }
      if (type === 'p2p_reneg') {
        void this.processGuestRenegotiateSignal(pc, {
          kind: msg.kind === 'answer' ? 'answer' : 'offer',
          sdp: typeof msg.sdp === 'string' ? msg.sdp : '',
          seq: typeof msg.seq === 'number' ? msg.seq : undefined,
        });
        return;
      }
      if (type === 'p2p_reneg_ice' && msg.candidate && typeof msg.candidate === 'object') {
        void this.addGuestOnlineIceCandidate(msg.candidate as RTCIceCandidateInit);
        return;
      }
      if (type === 'room_joined') {
        this.p2pGuestJoined = true;
        stopHelloRetry();
        this.connected = true;
        this.endpointLabel = 'Firebase WebRTC';
        if (typeof msg.assignedClientId === 'string') {
          this.clientId = msg.assignedClientId;
        }
        this.cb.onStatusChange?.(true, [], this.pingMs, this.endpointLabel, this.clientId);
        this.startP2PPingLoop();
      }
      if (type === 'room_closed') {
        if (this.disposed || this.p2pGuestPc !== pc) return;
        stopHelloRetry();
        this.cleanupP2P();
        this.cb.onRoomClosed?.(String(msg.reason || 'closed'));
        return;
      }
      this.handleInboundMessage(msg);
    };

    pc.ondatachannel = (ev) => {
      const ch = ev.channel;
      if (ch.label === 'sync') {
        this.p2pGuestSync = ch;
        ch.onmessage = (m) => handleHostMessage(String(m.data));
      } else {
        this.p2pGuestCtrl = ch;
        ch.onmessage = (m) => handleHostMessage(String(m.data));
        ch.onopen = () => {
          startHelloHandshake();
        };
        ch.onclose = () => {
          if (this.disposed || this.p2pGuestPc !== pc) return;
          stopHelloRetry();
          if (this.p2pMode === 'guest' && this.p2pGuestJoined) {
            this.cleanupP2P();
            this.cb.onRoomClosed?.('host_disconnected');
          }
        };
        if (ch.readyState === 'open') {
          startHelloHandshake();
        }
      }
    };

    const failGuestConnection = () => {
      stopHelloRetry();
      const wasJoined = this.p2pGuestJoined;
      this.cleanupP2P();
      if (wasJoined) {
        this.cb.onRoomClosed?.('connection_lost');
      } else {
        this.cb.onRoomError?.('تعذر إتمام الاتصال المباشر مع المضيف');
      }
    };

    const scheduleGuestIceRecovery = (delayBeforeRestartMs: number) => {
      if (this.p2pGuestDisconnectTimer !== null || this.disposed) return;
      this.p2pGuestDisconnectTimer = window.setTimeout(() => {
        this.p2pGuestDisconnectTimer = null;
        if (this.disposed || this.p2pGuestPc !== pc || pc.signalingState === 'closed') return;
        const curCs = pc.connectionState;
        const curIcs = pc.iceConnectionState;
        if (curCs === 'connected' || curIcs === 'connected' || curIcs === 'completed') return;
        void this.triggerGuestIceRestart(pc).then((restarted) => {
          if (this.disposed || this.p2pGuestPc !== pc || pc.signalingState === 'closed') return;
          if (restarted) {
            this.p2pGuestDisconnectTimer = window.setTimeout(() => {
              this.p2pGuestDisconnectTimer = null;
              if (this.p2pGuestPc !== pc) return;
              const finalCs = pc.connectionState;
              const finalIcs = pc.iceConnectionState;
              if (finalCs !== 'connected' && finalIcs !== 'connected' && finalIcs !== 'completed') {
                failGuestConnection();
              }
            }, 8500);
          } else {
            failGuestConnection();
          }
        });
      }, delayBeforeRestartMs);
    };

    const handleOnlineGuestConnState = () => {
      if (this.p2pGuestPc !== pc) return;
      const cs = pc.connectionState;
      const ics = pc.iceConnectionState;
      if (cs === 'connected' || ics === 'connected' || ics === 'completed') {
        this.clearGuestDisconnectTimer();
        this.p2pGuestIceRestarted = false;
        this.p2pGuestIceRestartAttempts = 0;
        this.p2pGuestIceRestartInFlight = false;
        return;
      }
      if (cs === 'closed' || ics === 'closed') {
        failGuestConnection();
        return;
      }
      if (cs === 'failed' || ics === 'failed') {
        if (
          this.p2pGuestJoined &&
          this.p2pGuestIceRestartAttempts === 0 &&
          (this.p2pGuestOnRenegotiate || this.p2pGuestCtrl?.readyState === 'open')
        ) {
          scheduleGuestIceRecovery(0);
          return;
        }
        if (this.p2pMode === 'guest') {
          failGuestConnection();
        }
        return;
      }
      if (cs === 'disconnected' || ics === 'disconnected') {
        scheduleGuestIceRecovery(2500);
      }
    };
    pc.onconnectionstatechange = handleOnlineGuestConnState;
    pc.oniceconnectionstatechange = handleOnlineGuestConnState;

    try {
      await pc.setRemoteDescription({ type: 'offer', sdp: offerSdp });
      await this.flushGuestPendingIce();
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      const localDesc = await gatherIceDescription(pc, 2300);
      return localDesc.sdp;
    } catch (err) {
      stopHelloRetry();
      this.cleanupP2P();
      throw err instanceof Error ? err : new Error('تعذر الرد على دعوة اللوبي');
    }
  }

  attachOnlineGuestSignalingCleanup(cleanup: () => void): void {
    if (this.p2pMode !== 'guest' || !this.p2pGuestPc) {
      try { cleanup(); } catch { /* ignore */ }
      return;
    }
    const prev = this.p2pGuestCleanupSignaling;
    this.p2pGuestCleanupSignaling = () => {
      if (prev) {
        try { prev(); } catch { /* ignore */ }
      }
      try { cleanup(); } catch { /* ignore */ }
    };
  }

  async handleOnlineGuestRenegotiate(signal: P2PRenegotiatePayload): Promise<void> {
    await this.processGuestRenegotiateSignal(this.p2pGuestPc, signal);
  }

  private async triggerGuestIceRestart(pc: RTCPeerConnection): Promise<boolean> {
    if (
      this.disposed ||
      this.p2pGuestPc !== pc ||
      pc.signalingState === 'closed' ||
      this.p2pGuestMakingOffer
    ) {
      return false;
    }
    if (this.p2pGuestIceRestartAttempts >= 3) {
      return false;
    }
    if (!this.p2pGuestIsOnline && this.p2pGuestCtrl?.readyState !== 'open') {
      if (!this.p2pGuestIceRestarted && typeof pc.restartIce === 'function') {
        this.p2pGuestIceRestarted = true;
        this.p2pGuestIceRestartAttempts += 1;
        try {
          pc.restartIce();
          return true;
        } catch {
          return false;
        }
      }
      return false;
    }
    this.p2pGuestIceRestartAttempts += 1;
    this.p2pGuestIceRestarted = true;
    this.p2pGuestIceRestartInFlight = true;
    this.p2pGuestMakingOffer = true;
    try {
      if (typeof pc.restartIce === 'function') {
        pc.restartIce();
      }
      const offer = await pc.createOffer({ iceRestart: true });
      if (this.disposed || this.p2pGuestPc !== pc || (pc.signalingState as string) === 'closed') return false;
      await pc.setLocalDescription(offer);
      const sdp = pc.localDescription?.sdp || offer.sdp;
      if (!sdp) return false;
      const seq = ++this.p2pGuestRenegSeq;
      let sent = false;
      if (this.p2pGuestCtrl?.readyState === 'open') {
        sent = this.sendP2PChannel(this.p2pGuestCtrl, {
          type: 'p2p_reneg',
          kind: 'offer',
          sdp,
          seq,
          fromSide: 'guest',
        }) || sent;
      }
      if (this.p2pGuestOnRenegotiate) {
        this.p2pGuestOnRenegotiate({ kind: 'offer', sdp, seq });
        sent = true;
      }
      return sent;
    } catch {
      return false;
    } finally {
      this.p2pGuestMakingOffer = false;
    }
  }

  private async processGuestRenegotiateSignal(
    pc: RTCPeerConnection | null,
    signal: P2PRenegotiatePayload
  ): Promise<void> {
    if (
      this.disposed ||
      !pc ||
      this.p2pGuestPc !== pc ||
      pc.signalingState === 'closed' ||
      !signal.sdp
    ) {
      return;
    }
    const dedupKey = `${signal.kind}:${fnv1aHashStr(signal.sdp)}`;
    if (this.p2pGuestSeenRenegKeys.has(dedupKey)) return;
    this.p2pGuestSeenRenegKeys.add(dedupKey);
    if (this.p2pGuestSeenRenegKeys.size > 32) {
      const oldest = this.p2pGuestSeenRenegKeys.values().next().value;
      if (oldest !== undefined) this.p2pGuestSeenRenegKeys.delete(oldest);
    }

    try {
      if (signal.kind === 'offer') {
        // Guest is polite: roll back colliding local restart offer before accepting host offer
        const decision = resolvePerfectNegotiationOffer(
          true,
          this.p2pGuestMakingOffer,
          pc.signalingState
        );
        if (decision.action === 'rollback_and_accept') {
          try {
            await pc.setRemoteDescription({ type: 'rollback' });
          } catch {
            // ignore rollback error
          }
        }
        await pc.setRemoteDescription({ type: 'offer', sdp: signal.sdp });
        await this.flushGuestPendingIce();
        const answer = await pc.createAnswer();
        if (this.disposed || this.p2pGuestPc !== pc || (pc.signalingState as string) === 'closed') return;
        await pc.setLocalDescription(answer);
        const ansSdp = pc.localDescription?.sdp || answer.sdp;
        if (!ansSdp) return;
        const seq = ++this.p2pGuestRenegSeq;
        if (this.p2pGuestCtrl?.readyState === 'open') {
          this.sendP2PChannel(this.p2pGuestCtrl, {
            type: 'p2p_reneg',
            kind: 'answer',
            sdp: ansSdp,
            seq,
            fromSide: 'guest',
          });
        }
        this.p2pGuestOnRenegotiate?.({ kind: 'answer', sdp: ansSdp, seq });
      } else if (signal.kind === 'answer') {
        if (pc.signalingState === 'have-local-offer') {
          await pc.setRemoteDescription({ type: 'answer', sdp: signal.sdp });
          await this.flushGuestPendingIce();
        }
      }
    } catch {
      // Ignore transient negotiation race errors
    }
  }

  async addGuestOnlineIceCandidate(candidate: RTCIceCandidateInit): Promise<void> {
    if (!this.p2pGuestPc) return;
    if (!this.p2pGuestPc.remoteDescription) {
      if (this.p2pGuestPendingIce.length < 64) {
        this.p2pGuestPendingIce.push(candidate);
      }
      return;
    }
    try {
      await this.p2pGuestPc.addIceCandidate(candidate);
    } catch {
      // Ignore late or duplicate ICE candidate
    }
  }

  // ==================== Match & Lobby Actions ====================

  selectTeam(team: LanTeamChoice, custom: CarCustomization, playerName: string) {
    if (this.wsRole !== 'none') {
      this.sendWs({
        type: 'select_team',
        team,
        custom,
        playerName,
        ...(this.mySocialId ? { socialId: this.mySocialId } : {}),
      });
      return;
    }
    if (this.p2pMode === 'host' && this.p2pHostRoom) {
      const room = this.p2pHostRoom;
      room.host.custom = { ...custom };
      if (this.mySocialId) room.host.socialId = this.mySocialId;
      if (playerName.trim()) room.host.name = playerName.trim().slice(0, 20);
      room.hostName = room.host.name;
      const err = this.applyHostTeamChoice(room, room.host, team);
      if (err) {
        this.cb.onRoomError?.(err);
        return;
      }
      const ser = this.serializeP2PRoom(room);
      const teamAr =
        team === 'blue' ? 'الفريق الأزرق' : team === 'orange' ? 'الفريق البرتقالي' : 'المشاهدة';
      const notice = `انضم ${room.host.name} إلى ${teamAr}`;
      this.cb.onTeamAssigned?.(room.host.slotIndex, ser.slots, ser);
      this.cb.onRosterUpdated?.(ser, ser.slots, notice);
      this.broadcastP2PRoom({
        type: 'roster_updated',
        room: ser,
        slots: ser.slots,
        hostCustom: room.host.custom,
        notice,
      });
      return;
    }
    if (this.p2pMode === 'guest') {
      if (this.p2pGuestHello) {
        this.p2pGuestHello.custom = { ...custom };
        if (playerName.trim()) this.p2pGuestHello.guestName = playerName.trim().slice(0, 20);
      }
      this.sendP2PChannel(this.p2pGuestCtrl, {
        type: 'select_team',
        team,
        custom,
        playerName,
        ...(this.mySocialId ? { socialId: this.mySocialId } : {}),
      });
    }
  }

  sendRoomFriendSignal(
    targetSocialId: string,
    kind: 'request' | 'accept',
    playerName: string
  ): boolean {
    const cleanTarget = String(targetSocialId || '').replace(/\D/g, '').slice(0, 6);
    if (!/^[1-9]\d{5}$/.test(cleanTarget) || !this.mySocialId || cleanTarget === this.mySocialId) {
      return false;
    }
    const payload = {
      type: 'room_friend_signal',
      kind,
      fromSocialId: this.mySocialId,
      fromName: String(playerName || 'لاعب').trim().slice(0, 20) || 'لاعب',
      targetSocialId: cleanTarget,
    };
    if (this.wsRole !== 'none') {
      return this.sendWs(payload);
    }
    if (this.p2pMode === 'host' && this.p2pHostRoom) {
      let sent = false;
      for (const peer of this.p2pPeers.values()) {
        const m = peer.memberId ? this.p2pHostRoom.members.get(peer.memberId) : null;
        if (m && m.socialId === cleanTarget) {
          if (this.sendP2PChannel(peer.ctrl, payload)) sent = true;
        }
      }
      return sent;
    }
    if (this.p2pMode === 'guest') {
      return this.sendP2PChannel(this.p2pGuestCtrl, payload);
    }
    return false;
  }

  updateCustomization(custom: CarCustomization, playerName?: string) {
    if (this.wsRole !== 'none') {
      this.sendWs({
        type: 'update_custom',
        custom,
        ...(playerName && playerName.trim() ? { playerName: playerName.trim().slice(0, 20) } : {}),
      });
      return;
    }
    if (this.p2pMode === 'host' && this.p2pHostRoom) {
      const room = this.p2pHostRoom;
      room.host.custom = { ...custom };
      if (playerName && playerName.trim()) {
        room.host.name = playerName.trim().slice(0, 20);
        room.hostName = room.host.name;
      }
      if (room.host.slotIndex !== null) {
        room.slots[room.host.slotIndex].custom = { ...custom };
        room.slots[room.host.slotIndex].playerName = room.host.name;
      }
      const ser = this.serializeP2PRoom(room);
      this.cb.onRosterUpdated?.(ser, ser.slots);
      this.broadcastP2PRoom({
        type: 'roster_updated',
        room: ser,
        slots: ser.slots,
        hostCustom: room.host.custom,
      });
      return;
    }
    if (this.p2pMode === 'guest') {
      if (this.p2pGuestHello) {
        this.p2pGuestHello.custom = { ...custom };
        if (playerName && playerName.trim()) {
          this.p2pGuestHello.guestName = playerName.trim().slice(0, 20);
        }
      }
      this.sendP2PChannel(this.p2pGuestCtrl, {
        type: 'update_custom',
        custom,
        ...(playerName && playerName.trim() ? { playerName: playerName.trim().slice(0, 20) } : {}),
      });
    }
  }

  sendQuickChat(text: string) {
    const cleaned = String(text || '').trim().slice(0, 80);
    if (!cleaned) return;
    if (this.wsRole !== 'none') {
      this.sendWs({ type: 'quick_chat', text: cleaned });
      return;
    }
    if (this.p2pMode === 'host' && this.p2pHostRoom) {
      const room = this.p2pHostRoom;
      const team: LanTeamChoice =
        room.host.slotIndex === null ? 'spectate' : room.host.slotIndex < 4 ? 'blue' : 'orange';
      const payload = { type: 'quick_chat', senderName: room.host.name, team, text: cleaned };
      this.handleInboundMessage(payload);
      this.broadcastP2PRoom(payload);
      return;
    }
    if (this.p2pMode === 'guest') {
      this.sendP2PChannel(this.p2pGuestCtrl, { type: 'quick_chat', text: cleaned });
    }
  }

  sendRematchVote() {
    if (this.wsRole !== 'none') {
      this.sendWs({ type: 'rematch_vote' });
      return;
    }
    if (this.p2pMode === 'host' && this.p2pHostRoom) {
      this.processP2PRematchVote(this.p2pHostRoom.host.id);
      return;
    }
    if (this.p2pMode === 'guest') {
      this.sendP2PChannel(this.p2pGuestCtrl, { type: 'rematch_vote' });
    }
  }

  notifyMatchEnded() {
    if (this.wsRole === 'host') {
      this.sendWs({ type: 'match_ended' });
      return;
    }
    if (this.p2pMode === 'host' && this.p2pHostRoom) {
      this.p2pHostRoom.rematchVotes.clear();
      this.p2pHostRoom.status = 'waiting';
      const ser = this.serializeP2PRoom(this.p2pHostRoom);
      this.broadcastP2PRoom({ type: 'roster_updated', room: ser, slots: ser.slots });
    }
  }

  returnToLobby() {
    if (this.wsRole === 'host') {
      if (this.wsRoom) {
        this.wsRoom = { ...this.wsRoom, status: 'waiting' };
      }
      this.sendWs({ type: 'return_to_lobby' });
      this.cb.onLobbyPartnerChange?.(this.getLobbyPartner());
      this.cb.onLobbyMembersChange?.(this.getLobbyMembers());
      return;
    }
    if (this.wsRole === 'guest') {
      this.cb.onLobbyPartnerChange?.(this.getLobbyPartner());
      this.cb.onLobbyMembersChange?.(this.getLobbyMembers());
      return;
    }
    if (this.p2pMode === 'host' && this.p2pHostRoom) {
      const wasPlaying = this.p2pHostRoom.status === 'playing';
      this.p2pHostRoom.rematchVotes.clear();
      this.p2pHostRoom.status = 'waiting';
      const ser = this.serializeP2PRoom(this.p2pHostRoom);
      this.broadcastP2PRoom({
        type: 'returned_to_lobby',
        room: ser,
        slots: ser.slots,
        forceReturn: wasPlaying,
      });
      this.cb.onLobbyPartnerChange?.(this.getLobbyPartner());
      this.cb.onLobbyMembersChange?.(this.getLobbyMembers());
      return;
    }
    if (this.p2pMode === 'guest') {
      this.cb.onLobbyPartnerChange?.(this.getLobbyPartner());
      this.cb.onLobbyMembersChange?.(this.getLobbyMembers());
    }
  }

  leaveRoom() {
    this.clearWsActionTimer();
    if (this.wsReclaimRetryTimer !== null) {
      window.clearTimeout(this.wsReclaimRetryTimer);
      this.wsReclaimRetryTimer = null;
    }
    this.wsReclaimRetryCount = 0;
    this.wsHostPassword = '';
    this.wsGuestPassword = '';
    this.wsPendingSend = [];
    this.wsLastJoinRequest = null;
    this.wsGuestProfile = null;
    if (this.wsRole !== 'none') {
      this.sendWs({ type: 'leave_room' });
      this.wsRole = 'none';
      this.wsRoom = null;
      this.wsMySlot = null;
      this.wsHostCustom = null;
      this.wsGuestPartner = null;
    }
    if (this.p2pMode === 'host') {
      this.broadcastP2PRoom({ type: 'room_closed', reason: 'host_left' });
      this.cleanupP2P();
    } else if (this.p2pMode === 'guest') {
      this.sendP2PChannel(this.p2pGuestCtrl, { type: 'p2p_bye' });
      this.cleanupP2P();
    }
    this.cb.onLobbyPartnerChange?.(null);
    this.cb.onLobbyMembersChange?.([]);
    this.emitStatus();
  }

  kickMember(memberId: string) {
    const targetId = String(memberId || '').trim();
    if (!targetId || targetId === 'self') return;
    const selfId = this.getClientId();
    if ((selfId && targetId === selfId) || (this.wsClientId && targetId === this.wsClientId)) return;
    if (this.mySocialId && targetId === this.mySocialId) return;

    if (this.wsRole === 'host' && this.wsRoom) {
      let resolvedId = targetId;
      if (targetId === 'partner' && Array.isArray(this.wsRoom.members)) {
        const guest = this.wsRoom.members.find(
          (m) => m.role !== 'host' && m.clientId !== selfId && (!this.mySocialId || m.socialId !== this.mySocialId)
        );
        if (!guest) return;
        resolvedId = guest.socialId || guest.clientId;
      }
      this.sendWs({ type: 'kick_member', targetId: resolvedId });
      return;
    }

    if (this.p2pMode === 'host' && this.p2pHostRoom) {
      const room = this.p2pHostRoom;
      let targetMember: P2PHostMember | null = null;
      for (const m of room.members.values()) {
        if (m.role === 'host') continue;
        if (targetId === 'partner' || m.id === targetId || (m.socialId && m.socialId === targetId)) {
          targetMember = m;
          break;
        }
      }
      if (!targetMember) return;
      const kickedName = targetMember.name;
      for (const [peerId, peer] of this.p2pPeers.entries()) {
        if (peer.memberId === targetMember.id) {
          peer.memberId = null;
          if (peer.disconnectGraceTimer !== null) {
            window.clearTimeout(peer.disconnectGraceTimer);
            peer.disconnectGraceTimer = null;
          }
          if (peer.cleanupSignaling) {
            try { peer.cleanupSignaling(); } catch { /* ignore */ }
            peer.cleanupSignaling = undefined;
          }
          this.sendP2PChannel(peer.ctrl, { type: 'room_closed', reason: 'kicked' });
          this.p2pPeers.delete(peerId);
          const kt = window.setTimeout(() => {
            this.p2pPendingKickTimers.delete(kt);
            this.closePeerChannelsAndPc(peer);
          }, 80);
          this.p2pPendingKickTimers.add(kt);
          break;
        }
      }
      this.p2pPeerPings.delete(targetMember.id);
      this.p2pPeerPingEma.delete(targetMember.id);
      this.releaseP2PMemberSlot(room, targetMember);
      room.members.delete(targetMember.id);
      room.rematchVotes.delete(targetMember.token);
      room.rematchVotes.delete(targetMember.id);
      const ser = this.serializeP2PRoom(room);
      this.cb.onGuestLeft?.(kickedName);
      this.cb.onLobbyPartnerChange?.(this.getLobbyPartner());
      this.cb.onLobbyMembersChange?.(this.getLobbyMembers());
      this.cb.onRosterUpdated?.(ser, ser.slots, `تم طرد ${kickedName} من اللوبي`);
      this.broadcastP2PRoom({
        type: 'roster_updated',
        room: ser,
        slots: ser.slots,
        hostCustom: room.host.custom,
        notice: `تم طرد ${kickedName} من اللوبي`,
      });
    }
  }

  startMatch(mapTheme: ArenaThemeId, durationSec: number, arenaLayout?: ArenaLayoutId) {
    if (this.wsRole === 'host') {
      this.sendWs({
        type: 'start_match',
        mapTheme,
        durationSec,
        ...(arenaLayout ? { arenaLayout } : {}),
      });
      return;
    }
    if (this.p2pMode === 'host' && this.p2pHostRoom) {
      const room = this.p2pHostRoom;
      room.rematchVotes.clear();
      room.mapTheme = mapTheme;
      if (arenaLayout) room.arenaLayout = arenaLayout;
      if (durationSec === 180 || durationSec === 300) room.durationSec = durationSec;

      // Guarantee human players are assigned valid slots so cars are never all-bot/hidden on match start
      const takenSlots = new Set<number>();
      if (room.host.slotIndex !== null) takenSlots.add(room.host.slotIndex);
      for (const m of room.members.values()) {
        if (m.role !== 'host' && m.slotIndex !== null) takenSlots.add(m.slotIndex);
      }
      if (takenSlots.size === 0 || !room.botFill) {
        if (room.host.slotIndex === null) {
          const freeBlue = ([0, 1, 2, 3] as SlotIndex[]).find((idx) => !takenSlots.has(idx));
          const freeAny = freeBlue ?? ([4, 5, 6, 7] as SlotIndex[]).find((idx) => !takenSlots.has(idx)) ?? 0;
          room.host.slotIndex = freeAny;
          takenSlots.add(freeAny);
        }
        for (const m of room.members.values()) {
          if (m.role === 'host' || m.slotIndex !== null) continue;
          const freeOpp = ([4, 5, 6, 7, 1, 2, 3, 0] as SlotIndex[]).find((idx) => !takenSlots.has(idx));
          if (freeOpp !== undefined) {
            m.slotIndex = freeOpp;
            takenSlots.add(freeOpp);
          }
        }
      }

      room.status = 'playing';
      const ser = this.serializeP2PRoom(room);
      this.cb.onMatchStarted?.(ser, room.host.id, room.host.slotIndex);
      for (const peer of this.p2pPeers.values()) {
        const m = peer.memberId ? room.members.get(peer.memberId) : null;
        if (m) {
          this.sendP2PChannel(peer.ctrl, {
            type: 'match_started',
            room: ser,
            myClientId: m.id,
            mySlot: m.slotIndex,
            ...(room.activeMatchId ? { matchId: room.activeMatchId } : {}),
          });
        }
      }
    }
  }

  assignQuickMatchTeamsAndStart(opts: {
    mapTheme: ArenaThemeId;
    durationSec: number;
    arenaLayout?: ArenaLayoutId;
    ranked: boolean;
    matchId: string;
  }) {
    if (this.p2pMode !== 'host' || !this.p2pHostRoom) return;
    const room = this.p2pHostRoom;
    room.rematchVotes.clear();
    room.mapTheme = opts.mapTheme;
    if (opts.arenaLayout) room.arenaLayout = opts.arenaLayout;
    if (opts.durationSec === 180 || opts.durationSec === 300) room.durationSec = opts.durationSec;
    room.botFill = false;
    room.isRankedMatch = opts.ranked;
    room.activeMatchId = opts.matchId;

    // Reset slots & assign host to Blue (0) and guests to opposing Orange (4..7) first
    room.slots = createInitialSlots();
    room.host.slotIndex = 0;

    let orangeIdx = 4;
    let blueIdx = 1;
    for (const member of room.members.values()) {
      if (member.role === 'host') continue;
      if (orangeIdx <= 7) {
        member.slotIndex = orangeIdx as SlotIndex;
        orangeIdx += 1;
      } else if (blueIdx <= 3) {
        member.slotIndex = blueIdx as SlotIndex;
        blueIdx += 1;
      } else {
        member.slotIndex = null;
      }
    }

    room.status = 'playing';
    const ser = this.serializeP2PRoom(room);
    this.cb.onMatchStarted?.(ser, room.host.id, room.host.slotIndex);
    for (const peer of this.p2pPeers.values()) {
      const m = peer.memberId ? room.members.get(peer.memberId) : null;
      if (m) {
        this.sendP2PChannel(peer.ctrl, {
          type: 'match_started',
          room: ser,
          myClientId: m.id,
          mySlot: m.slotIndex,
          matchId: opts.matchId,
        });
      }
    }
  }

  sendGuestInput(payload: NetGuestInput) {
    if (this.pingMs > 0) {
      payload.ping = this.pingMs;
    }
    const inputBufCap = 12288;
    if (this.wsRole === 'guest') {
      if (this.wsMySlot !== null) {
        payload.slotIndex = this.wsMySlot;
      }
      if (this.ws && this.ws.readyState === WebSocket.OPEN && this.ws.bufferedAmount < inputBufCap) {
        this.sendWs({ type: 'guest_input', payload });
      }
      return;
    }
    if (this.p2pMode === 'guest') {
      if (this.p2pGuestMySlot !== null) {
        payload.slotIndex = this.p2pGuestMySlot;
      }
      const msg = { type: 'guest_input', payload };
      const jumpChanged = payload.jumpSeq !== this.p2pGuestLastJumpSeq;
      if (jumpChanged) {
        this.p2pGuestLastJumpSeq = payload.jumpSeq;
        if (
          this.p2pGuestCtrl &&
          this.p2pGuestCtrl.readyState === 'open' &&
          this.p2pGuestCtrl.bufferedAmount < 4096
        ) {
          this.sendP2PChannel(this.p2pGuestCtrl, msg);
          return;
        }
      }
      // Route continuous input ticks over unordered unreliable sync channel, falling back to ctrl if sync isn't open yet
      if (
        this.p2pGuestSync &&
        this.p2pGuestSync.readyState === 'open' &&
        this.p2pGuestSync.bufferedAmount < inputBufCap
      ) {
        this.sendP2PChannel(this.p2pGuestSync, msg);
      } else if (
        this.p2pGuestCtrl &&
        this.p2pGuestCtrl.readyState === 'open' &&
        this.p2pGuestCtrl.bufferedAmount < inputBufCap
      ) {
        this.sendP2PChannel(this.p2pGuestCtrl, msg);
      }
    }
  }

  sendStateSync(payload: NetStateSnapshot) {
    const syncBufCap = 24576;
    if (this.wsRole === 'host') {
      if (this.ws && this.ws.readyState === WebSocket.OPEN && this.ws.bufferedAmount < syncBufCap) {
        this.sendWs({ type: 'state_sync', payload });
      }
      return;
    }
    if (this.p2pMode === 'host') {
      if (this.p2pPeers.size === 0) return;
      const encoded = JSON.stringify({ type: 'state_sync', payload });
      for (const peer of this.p2pPeers.values()) {
        // Send high-frequency snapshots over unordered/unreliable sync channel, falling back to ctrl until sync opens
        if (peer.sync.readyState === 'open' && peer.sync.bufferedAmount < syncBufCap) {
          try { peer.sync.send(encoded); } catch { /* ignore */ }
        } else if (peer.ctrl.readyState === 'open' && peer.ctrl.bufferedAmount < syncBufCap) {
          try { peer.ctrl.send(encoded); } catch { /* ignore */ }
        }
      }
    }
  }

  sendMatchEvent(payload: NetEventMsg) {
    if (this.wsRole === 'host') {
      this.sendWs({ type: 'match_event', payload });
      return;
    }
    if (this.p2pMode === 'host') {
      this.broadcastP2PRoom({ type: 'match_event', payload });
    }
  }

  dispose() {
    this.disposed = true;
    this.stopWsPingLoop();
    this.clearWsActionTimer();
    if (this.wsReclaimRetryTimer !== null) {
      window.clearTimeout(this.wsReclaimRetryTimer);
      this.wsReclaimRetryTimer = null;
    }
    if (this.wsReconnectTimer !== null) {
      window.clearTimeout(this.wsReconnectTimer);
      this.wsReconnectTimer = null;
    }
    this.wsHostPassword = '';
    this.wsGuestPassword = '';
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onclose = null;
        this.ws.onerror = null;
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.stopP2PPingLoop();
    this.cleanupP2P();
  }
}
