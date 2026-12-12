import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { ScrollSliderPanel } from './ScrollSliderPanel';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import QRCode from 'qrcode';
import {
  Activity,
  Bell,
  Camera,
  Check,
  ChevronDown,
  Clock,
  Copy,
  ImagePlus,
  KeyRound,
  Link2,
  Loader2,
  Palette,
  Play,
  QrCode,
  Radio,
  RefreshCw,
  Share2,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import { ARENA_LAYOUTS } from '../stadium/constants';
import { LanMultiplayerClient, normalizeRoomKey } from '../stadium/multiplayer';
import { PersistedGameSettings } from '../stadium/settings';
import { FriendActionResult } from '../stadium/socialFirebase';
import { ArenaLayoutId, ArenaThemeId, LanRoomInfo, MatchSizeId } from '../stadium/types';

export interface ActiveLanLobby {
  role: 'host' | 'guest';
  room: LanRoomInfo;
}

const THEME_LABELS: Record<ArenaThemeId, string> = {
  cyber: 'طوكيو النيون',
  sunset: 'الواحة الشمسية',
  orbital: 'المحطة المدارية',
};

const MATCH_SIZE_LABELS: Record<MatchSizeId, string> = {
  '1v1': '1 ضد 1',
  '2v2': '2 ضد 2',
  '3v3': '3 ضد 3',
  '4v4': '4 ضد 4',
};

type BarcodeDetectorInstance = {
  detect: (src: ImageBitmap | HTMLCanvasElement) => Promise<Array<{ rawValue?: string }>>;
};

async function detectWithNativeBarcode(src: ImageBitmap | HTMLCanvasElement): Promise<string | null> {
  if (typeof window === 'undefined' || !('BarcodeDetector' in window)) return null;
  try {
    const DetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts?: { formats?: string[] }) => BarcodeDetectorInstance;
      }
    ).BarcodeDetector;
    if (!DetectorCtor) return null;
    const detector = new DetectorCtor({ formats: ['qr_code'] });
    const hits = await detector.detect(src);
    for (const h of hits) {
      const val = h.rawValue?.trim();
      if (val) return val;
    }
  } catch {
    // Fall back to html5-qrcode ZXing decoder
  }
  return null;
}

function canvasToPngFile(canvas: HTMLCanvasElement, filename: string): Promise<File | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      resolve(blob ? new File([blob], filename, { type: 'image/png' }) : null);
    }, 'image/png');
  });
}

async function loadImageSourceFromFile(file: File): Promise<{
  source: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => {
          try { bitmap.close(); } catch { /* ignore */ }
        },
      };
    } catch {
      // Fallback to HTMLImageElement
    }
  }
  return await new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('IMAGE_LOAD_FAILED'));
    };
    img.src = objectUrl;
  });
}

async function decodeQrFromImageFile(file: File): Promise<string> {
  const probeNative = new Html5Qrcode('lan-qr-file-probe', {
    verbose: false,
    formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
    useBarCodeDetectorIfSupported: true,
  });
  const probeZxing = new Html5Qrcode('lan-qr-file-probe', {
    verbose: false,
    formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
    useBarCodeDetectorIfSupported: false,
  });

  const scanFileBoth = async (targetFile: File): Promise<string | null> => {
    try {
      const hit1 = await probeNative.scanFile(targetFile, false);
      if (hit1?.trim()) return hit1.trim();
    } catch {
      // Fall through to pure ZXing pass
    }
    try {
      const hit2 = await probeZxing.scanFile(targetFile, false);
      if (hit2?.trim()) return hit2.trim();
    } catch {
      // Continue
    }
    return null;
  };

  let imgCleanup: (() => void) | null = null;
  try {
    const loaded = await loadImageSourceFromFile(file);
    imgCleanup = loaded.cleanup;
    const { source, width, height } = loaded;

    if (typeof ImageBitmap !== 'undefined' && source instanceof ImageBitmap) {
      const directNative = await detectWithNativeBarcode(source);
      if (directNative) return directNative;
    }

    const directHit = await scanFileBoth(file);
    if (directHit) return directHit;

    const candidates: Array<() => HTMLCanvasElement> = [
      () => {
        const maxSide = 1100;
        const scale = Math.min(1, maxSide / Math.max(width, height));
        const dw = Math.max(1, Math.round(width * scale));
        const dh = Math.max(1, Math.round(height * scale));
        const pad = 28;
        const c = document.createElement('canvas');
        c.width = dw + pad * 2;
        c.height = dh + pad * 2;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(source, pad, pad, dw, dh);
        }
        return c;
      },
      () => {
        const cropSide = Math.max(1, Math.round(Math.min(width, height) * 0.72));
        const sx = Math.max(0, Math.round((width - cropSide) / 2));
        const sy = Math.max(0, Math.round((height - cropSide) / 2));
        const outSide = 840;
        const pad = 28;
        const c = document.createElement('canvas');
        c.width = outSide + pad * 2;
        c.height = outSide + pad * 2;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(source, sx, sy, cropSide, cropSide, pad, pad, outSide, outSide);
        }
        return c;
      },
      () => {
        const maxSide = 960;
        const scale = Math.min(1, maxSide / Math.max(width, height));
        const dw = Math.max(1, Math.round(width * scale));
        const dh = Math.max(1, Math.round(height * scale));
        const pad = 32;
        const c = document.createElement('canvas');
        c.width = dw + pad * 2;
        c.height = dh + pad * 2;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.filter = 'contrast(1.45) grayscale(1)';
          ctx.drawImage(source, pad, pad, dw, dh);
          ctx.filter = 'none';
        }
        return c;
      },
    ];

    for (let i = 0; i < candidates.length; i++) {
      const canvas = candidates[i]();
      const nativeHit = await detectWithNativeBarcode(canvas);
      if (nativeHit) return nativeHit;
      const pngFile = await canvasToPngFile(canvas, `qr-pass-${i}.png`);
      if (pngFile) {
        const hit = await scanFileBoth(pngFile);
        if (hit) return hit;
      }
    }

    throw new Error('NO_QR_FOUND');
  } finally {
    imgCleanup?.();
    try { probeNative.clear(); } catch { /* ignore */ }
    try { probeZxing.clear(); } catch { /* ignore */ }
  }
}

type ScanTarget = 'offer' | 'answer' | null;

export function LanMultiplayerModal({
  settings,
  onUpdateSettings,
  client,
  connected,
  pingMs,
  lanUrls = [],
  rooms = [],
  createdRoom,
  joinedRoom = null,
  initialCode = '',
  initialHostIp = '',
  errorMsg,
  onClearError,
  onCancelCreatedRoom,
  onLeaveJoinedRoom,
  onOpenGarage,
  mySocialId,
  friendIds,
  outgoingRequestIds,
  incomingRequestIds,
  onAddRoomFriend,
  onAcceptRoomFriend,
  onClose,
}: {
  settings: PersistedGameSettings;
  onUpdateSettings: (patch: Partial<PersistedGameSettings>) => void;
  client: LanMultiplayerClient;
  connected: boolean;
  pingMs: number;
  endpointLabel?: string;
  lanUrls?: string[];
  rooms?: LanRoomInfo[];
  createdRoom: LanRoomInfo | null;
  joinedRoom?: LanRoomInfo | null;
  initialCode?: string;
  initialHostIp?: string;
  errorMsg: string | null;
  onClearError: () => void;
  onCancelCreatedRoom: () => void;
  onLeaveJoinedRoom?: () => void;
  onOpenGarage?: () => void;
  mySocialId?: string;
  friendIds?: ReadonlySet<string>;
  outgoingRequestIds?: ReadonlySet<string>;
  incomingRequestIds?: ReadonlySet<string>;
  onAddRoomFriend?: (targetSocialId: string, targetName: string) => Promise<FriendActionResult>;
  onAcceptRoomFriend?: (fromSocialId: string) => Promise<void>;
  onServerEndpointChanged?: () => void;
  tourActiveStep?: string;
  onClose: () => void;
}) {
  const isEn = settings.language === 'en';
  const p2pMode = client.getP2PMode();
  const isP2PHost = Boolean(createdRoom) && p2pMode === 'host';
  const isWifiHost = Boolean(createdRoom) && p2pMode !== 'host';

  const themeLabels: Record<ArenaThemeId, string> = isEn
    ? { cyber: 'Neon Tokyo', sunset: 'Solar Oasis', orbital: 'Orbital Station' }
    : THEME_LABELS;
  const sizeLabels: Record<MatchSizeId, string> = isEn
    ? { '1v1': '1v1', '2v2': '2v2', '3v3': '3v3', '4v4': '4v4' }
    : MATCH_SIZE_LABELS;

  const [lanTransport, setLanTransport] = useState<'qr' | 'wifi'>(() =>
    initialCode || initialHostIp ? 'wifi' : 'qr'
  );
  const [roleTab, setRoleTab] = useState<'host' | 'guest'>(() =>
    initialCode ? 'guest' : 'host'
  );

  // Room Config
  const [roomName, setRoomName] = useState(() =>
    isEn ? `${settings.playerName}'s Room` : `غرفة ${settings.playerName}`
  );
  const [mapTheme, setMapTheme] = useState<ArenaThemeId>(settings.arenaTheme);
  const [arenaLayout, setArenaLayout] = useState<ArenaLayoutId>(settings.arenaLayout);
  const [matchSize, setMatchSize] = useState<MatchSizeId>(settings.matchSize);
  const [durationSec, setDurationSec] = useState<number>(settings.matchDurationSec);
  const [botFill, setBotFill] = useState(true);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  // Local Wi-Fi / Hotspot LAN Server State (Special Forces-style zero-internet LAN browser)
  const [localHostInput, setLocalHostInput] = useState<string>(() => initialHostIp || '');
  const [wifiJoinCode, setWifiJoinCode] = useState<string>(() => initialCode || '');
  const [wifiScanBusy, setWifiScanBusy] = useState(false);
  const [discoveredLanHosts, setDiscoveredLanHosts] = useState<
    Array<{ host: string; httpUrl: string; wsUrl: string; roomsCount: number }>
  >([]);

  // Offline Hotspot P2P QR State
  const [p2pOfferOut, setP2pOfferOut] = useState('');
  const [p2pAnswerIn, setP2pAnswerIn] = useState('');
  const [p2pOfferIn, setP2pOfferIn] = useState('');
  const [p2pAnswerOut, setP2pAnswerOut] = useState('');
  const [offerQrUrl, setOfferQrUrl] = useState('');
  const [answerQrUrl, setAnswerQrUrl] = useState('');
  const [showManualHost, setShowManualHost] = useState(false);
  const [showManualGuest, setShowManualGuest] = useState(false);
  const [p2pBusy, setP2pBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localNotice, setLocalNotice] = useState<string | null>(null);
  const [roomFriendBusyId, setRoomFriendBusyId] = useState<string | null>(null);
  const [roomFriendFeedback, setRoomFriendFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Offline Permissions & Local Hardware Diagnostic state (Zero Cloud/Internet calls)
  const [diagOpen, setDiagOpen] = useState(false);
  const [diagBusy, setDiagBusy] = useState(false);
  const [diagReport, setDiagReport] = useState<{
    cameraPerm: string;
    notifPerm: string;
    localModeNote: string;
  } | null>(null);
  const [notifPermState, setNotifPermState] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  // Live QR Camera Scanner State
  const [scanTarget, setScanTarget] = useState<ScanTarget>(null);
  const [scannerStatus, setScannerStatus] = useState<string | null>(null);

  const p2pGenInFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scanHandledRef = useRef(false);
  const onCameraDecodedRef = useRef<(decodedText: string, target: 'offer' | 'answer') => void>(() => {});
  const fileInputOfferRef = useRef<HTMLInputElement | null>(null);
  const fileInputAnswerRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const requestNotificationPerm = async () => {
    if (typeof Notification === 'undefined') {
      setNotifPermState('unsupported');
      setLocalError(isEn ? 'Notifications are not supported on this browser.' : 'المتصفح الحالي لا يدعم الإشعارات.');
      return;
    }
    try {
      const res = await Notification.requestPermission();
      if (!mountedRef.current) return;
      setNotifPermState(res);
      if (res === 'granted') {
        setLocalNotice(isEn ? 'Notifications enabled for invites & friend requests!' : 'تم تفعيل إذن الإشعارات للدعوات وطلبات الصداقة بنجاح!');
      } else {
        setLocalError(isEn ? 'Notification permission denied in browser settings.' : 'تم رفض إذن الإشعارات — يمكنك تفعيله من إعدادات المتصفح.');
      }
    } catch {
      if (mountedRef.current) {
        setLocalError(isEn ? 'Unable to request notification permission here.' : 'تعذر طلب إذن الإشعارات داخل هذه النافذة.');
      }
    }
  };

  const requestCameraPermTest = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setLocalError(
        isEn
          ? 'Camera API unavailable (HTTPS is required on mobile browsers).'
          : 'واجهة الكاميرا غير متاحة (متصفح الهاتف يتطلب رابط HTTPS لفتح الكاميرا).'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      stream.getTracks().forEach((t) => t.stop());
      if (mountedRef.current) {
        setLocalNotice(isEn ? 'Camera permission granted! QR scanning is ready.' : 'تم منح إذن الكاميرا بنجاح! مسح الباركود جاهز الآن.');
        void runDiagnostics();
      }
    } catch (err) {
      if (!mountedRef.current) return;
      const name = err instanceof Error ? err.name : '';
      setLocalError(
        name === 'NotAllowedError' || name === 'SecurityError'
          ? isEn
            ? 'Camera permission denied. Allow camera in browser/app settings.'
            : 'تم رفض إذن الكاميرا. اسمح بالكاميرا من إعدادات المتصفح أو افتح الرابط المباشر.'
          : isEn
            ? 'No camera detected or camera is in use by another app.'
            : 'لم يتم العثور على كاميرا متاحة أو أنها مستخدمة من تطبيق آخر.'
      );
    }
  };

  const runDiagnostics = async () => {
    setDiagOpen(true);
    setDiagBusy(true);

    let cameraPerm =
      typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function'
        ? isEn ? 'Available (Prompt)' : 'متاحة (بانتظار السماح)'
        : isEn ? 'Unavailable (Need HTTPS)' : 'غير متاحة (يلزم HTTPS)';
    try {
      if (typeof navigator.permissions?.query === 'function') {
        const st = await navigator.permissions.query({ name: 'camera' as PermissionName });
        cameraPerm =
          st.state === 'granted'
            ? isEn ? 'Granted' : 'مسموح'
            : st.state === 'denied'
              ? isEn ? 'Denied' : 'مرفوض'
              : isEn ? 'Prompt' : 'يُطلب عند الفتح';
      }
    } catch {
      // Ignore
    }

    const notif = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
    setNotifPermState(notif);
    const notifPerm =
      notif === 'granted'
        ? isEn ? 'Granted' : 'مسموح'
        : notif === 'denied'
          ? isEn ? 'Denied' : 'مرفوض'
          : notif === 'default'
            ? isEn ? 'Not requested yet' : 'غير مفعّل بعد'
            : isEn ? 'Unsupported' : 'غير مدعوم';

    const localModeNote =
      typeof window !== 'undefined' && window.location.protocol === 'https:'
        ? isEn
          ? 'Zero-Internet Hotspot QR Active (HTTPS)'
          : 'وضع الباركود أوفلاين جاهز بدون إنترنت'
        : isEn
          ? 'Offline QR + Local Wi-Fi LAN Ready'
          : 'وضع الباركود أوفلاين + شبكة Wi-Fi المحلية متاح';

    if (mountedRef.current) {
      setDiagReport({ cameraPerm, notifPerm, localModeNote });
      setDiagBusy(false);
    }
  };

  const handleScanLocalWifiServers = async () => {
    setWifiScanBusy(true);
    setLocalError(null);
    try {
      const found = await client.scanLocalLanServers();
      if (!mountedRef.current) return;
      setDiscoveredLanHosts(found);
      if (found.length > 0 && !client.isWsConnected()) {
        client.connectLocalLanServer(found[0].host);
        if (!localHostInput) setLocalHostInput(found[0].host);
      } else if (client.isWsConnected()) {
        client.refreshLocalLanRooms();
      }
    } finally {
      if (mountedRef.current) setWifiScanBusy(false);
    }
  };

  useEffect(() => {
    if (lanTransport === 'wifi' && !createdRoom && !joinedRoom) {
      void handleScanLocalWifiServers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lanTransport]);

  const handleConnectManualLanIp = () => {
    onClearError();
    setLocalError(null);
    setLocalNotice(null);
    const res = client.connectLocalLanServer(localHostInput);
    if (!res.ok) {
      setLocalError(res.error || (isEn ? 'Invalid local LAN IP' : 'عنوان LAN غير صحيح'));
      return;
    }
    setLocalNotice(
      isEn
        ? `Connecting locally to ${localHostInput}...`
        : `جارٍ الاتصال المحلي بالعنوان ${localHostInput}...`
    );
  };

  const handleCreateWifiLanRoom = () => {
    onClearError();
    setLocalError(null);
    setLocalNotice(null);
    if (!client.isWsConnected()) {
      const targetHost = localHostInput.trim() || discoveredLanHosts[0]?.host || '';
      if (targetHost) {
        const res = client.connectLocalLanServer(targetHost);
        if (!res.ok) {
          setLocalError(res.error || (isEn ? 'Unable to reach local LAN server' : 'تعذر الاتصال بخادم LAN المحلي'));
          return;
        }
      } else {
        setLocalError(
          isEn
            ? 'No local Wi-Fi LAN server detected on this network. Enter the Host IP (e.g. 192.168.43.1:3000) or use the Hotspot QR tab (no server needed!).'
            : 'لم يُعثر على خادم LAN محلي في الشبكة. أدخل IP المضيف (مثل 192.168.43.1:3000) أو استخدم تبويب "باركود هوتسبوت المباشر" بالأعلى بدون خادم!'
        );
        return;
      }
    }
    client.createRoom({
      hostName: settings.playerName || (isEn ? 'Host' : 'المضيف'),
      roomName:
        roomName.trim() ||
        (isEn ? `${settings.playerName}'s LAN Room` : `غرفة ${settings.playerName} المحلية`),
      mapTheme,
      arenaLayout,
      durationSec,
      matchSize,
      botFill,
      custom: settings.p1Custom,
    });
  };

  const handleJoinWifiLanRoom = (roomCode: string, targetWsUrl?: string) => {
    onClearError();
    setLocalError(null);
    setLocalNotice(null);
    const cleaned = normalizeRoomKey(roomCode);
    if (cleaned.length < 4) {
      setLocalError(isEn ? 'Enter a 4-digit room code' : 'أدخل كود الغرفة المكون من 4 أرقام');
      return;
    }
    if (!client.isWsConnected() && !targetWsUrl) {
      const targetHost = localHostInput.trim() || discoveredLanHosts[0]?.host || '';
      if (targetHost) {
        const res = client.connectLocalLanServer(targetHost);
        if (!res.ok) {
          setLocalError(res.error || (isEn ? 'Local LAN connection blocked' : 'تعذر الاتصال بالشبكة المحلية'));
          return;
        }
      }
    }
    client.joinRoom(
      cleaned,
      settings.playerName || (isEn ? 'Player 2' : 'اللاعب 2'),
      settings.p1Custom,
      '',
      targetWsUrl
    );
  };

  // Keep QR images synchronized whenever P2P offer/answer tokens change
  useEffect(() => {
    let active = true;
    if (!p2pOfferOut) {
      setOfferQrUrl('');
      return;
    }
    void QRCode.toDataURL(p2pOfferOut, {
      errorCorrectionLevel: 'L',
      margin: 2,
      width: 260,
      color: { dark: '#060911', light: '#ffffff' },
    })
      .then((url) => {
        if (active && mountedRef.current) setOfferQrUrl(url);
      })
      .catch(() => {
        if (active && mountedRef.current) setOfferQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [p2pOfferOut]);

  useEffect(() => {
    let active = true;
    if (!p2pAnswerOut) {
      setAnswerQrUrl('');
      return;
    }
    void QRCode.toDataURL(p2pAnswerOut, {
      errorCorrectionLevel: 'L',
      margin: 2,
      width: 260,
      color: { dark: '#060911', light: '#ffffff' },
    })
      .then((url) => {
        if (active && mountedRef.current) setAnswerQrUrl(url);
      })
      .catch(() => {
        if (active && mountedRef.current) setAnswerQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [p2pAnswerOut]);

  // If a P2P Host room is already active without an offer code yet, generate Step 1 QR automatically
  useEffect(() => {
    if (
      isP2PHost &&
      createdRoom &&
      !p2pOfferOut &&
      !p2pGenInFlightRef.current &&
      createdRoom.playerCount < createdRoom.maxPlayers
    ) {
      let alive = true;
      p2pGenInFlightRef.current = true;
      setP2pBusy(true);
      void client
        .createP2POffer()
        .then(({ token }) => {
          if (alive && mountedRef.current) setP2pOfferOut(token);
        })
        .catch((err) => {
          if (alive && mountedRef.current) {
            setLocalError(err instanceof Error ? err.message : 'تعذر توليد باركود الغرفة');
          }
        })
        .finally(() => {
          p2pGenInFlightRef.current = false;
          if (alive && mountedRef.current) setP2pBusy(false);
        });
      return () => {
        alive = false;
      };
    }
  }, [isP2PHost, createdRoom, p2pOfferOut, client]);

  const stopCameraScanner = async () => {
    const inst = scannerRef.current;
    scannerRef.current = null;
    if (inst) {
      try {
        if (inst.isScanning) {
          await inst.stop();
        }
      } catch {
        // Ignore
      }
      try {
        inst.clear();
      } catch {
        // Ignore
      }
    }
  };

  const handleCopy = (value: string, token: string) => {
    if (!value) return;
    try {
      void navigator.clipboard.writeText(value);
      setCopiedToken(token);
      window.setTimeout(() => {
        if (mountedRef.current) setCopiedToken(null);
      }, 1700);
    } catch {
      // Ignore
    }
  };

  const handleShareText = async (title: string, text: string, tokenKey: string) => {
    if (!text) return;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text });
        return;
      } catch {
        // Ignore
      }
    }
    handleCopy(text, tokenKey);
  };

  // ==================== Offline Hotspot QR P2P Actions ====================

  const handleStartP2PRoom = async () => {
    if (p2pGenInFlightRef.current) return;
    onClearError();
    setLocalError(null);
    setLocalNotice(null);
    setP2pOfferOut('');
    setP2pAnswerIn('');
    p2pGenInFlightRef.current = true;
    setP2pBusy(true);
    try {
      client.startP2PHostRoom({
        hostName: settings.playerName || (isEn ? 'Host' : 'المضيف'),
        roomName:
          roomName.trim() ||
          (isEn ? `${settings.playerName}'s Room` : `غرفة ${settings.playerName}`),
        mapTheme,
        arenaLayout,
        durationSec,
        matchSize,
        botFill,
        custom: settings.p1Custom,
      });

      const { token } = await client.createP2POffer();
      if (!mountedRef.current) return;
      setP2pOfferOut(token);
    } catch (err) {
      if (mountedRef.current) {
        setLocalError(err instanceof Error ? err.message : 'تعذر توليد باركود الغرفة');
      }
    } finally {
      p2pGenInFlightRef.current = false;
      if (mountedRef.current) setP2pBusy(false);
    }
  };

  const handleRegenerateHostCode = async () => {
    if (p2pGenInFlightRef.current) return;
    setLocalError(null);
    setLocalNotice(null);
    p2pGenInFlightRef.current = true;
    setP2pBusy(true);
    try {
      const { token } = await client.createP2POffer();
      if (!mountedRef.current) return;
      setP2pOfferOut(token);
      setP2pAnswerIn('');
    } catch (err) {
      if (mountedRef.current) {
        setLocalError(err instanceof Error ? err.message : 'تعذر تحديث الباركود');
      }
    } finally {
      p2pGenInFlightRef.current = false;
      if (mountedRef.current) setP2pBusy(false);
    }
  };

  const processHostAnswerToken = async (answerToken: string) => {
    if (!createdRoom || !answerToken.trim()) return;
    onClearError();
    setLocalError(null);
    setLocalNotice(null);
    setP2pBusy(true);
    try {
      await client.completeP2PAnswer(answerToken);
      if (!mountedRef.current) return;
      const nextCount = Math.max(2, (createdRoom.playerCount || 1) + 1);
      setP2pAnswerIn('');
      setP2pOfferOut('');
      if (createdRoom.maxPlayers <= 2) {
        client.startMatch(
          createdRoom.mapTheme,
          createdRoom.durationSec,
          createdRoom.arenaLayout
        );
      } else {
        setLocalNotice(
          isEn
            ? `Player connected (${nextCount}/${createdRoom.maxPlayers})! Scan another guest or press "Enter Match Now".`
            : `تم ربط اللاعب بنجاح (${nextCount}/${createdRoom.maxPlayers})! يمكنك ربط لاعب آخر أو الضغط على "دخول المباراة الآن".`
        );
        if (nextCount < createdRoom.maxPlayers) {
          p2pGenInFlightRef.current = true;
          try {
            const { token } = await client.createP2POffer();
            if (mountedRef.current) setP2pOfferOut(token);
          } finally {
            p2pGenInFlightRef.current = false;
          }
        }
      }
    } catch (err) {
      if (mountedRef.current) {
        setLocalError(err instanceof Error ? err.message : 'تعذر ربط اللاعب — تأكد من الباركود');
      }
    } finally {
      if (mountedRef.current) setP2pBusy(false);
    }
  };

  const processGuestOfferToken = async (offerToken: string) => {
    if (!offerToken.trim()) return;
    onClearError();
    setLocalError(null);
    setLocalNotice(null);
    setP2pBusy(true);
    try {
      const answerToken = await client.acceptP2POfferAndCreateAnswer(
        offerToken,
        settings.playerName || (isEn ? 'Player 2' : 'اللاعب 2'),
        settings.p1Custom
      );
      if (!mountedRef.current) return;
      setP2pOfferIn(offerToken);
      setP2pAnswerOut(answerToken);
      setLocalNotice(
        isEn
          ? 'Answer QR ready! Let the Host scan your screen to start playing.'
          : 'باركود الرد جاهز! خلّي المضيف يمسح شاشتك لبدء اللعب فوراً.'
      );
    } catch (err) {
      if (mountedRef.current) {
        setLocalError(err instanceof Error ? err.message : 'تعذر قراءة باركود المضيف');
      }
    } finally {
      if (mountedRef.current) setP2pBusy(false);
    }
  };

  const handleDecodedQrPayload = async (
    rawText: string,
    expectedTarget?: 'offer' | 'answer'
  ) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;

    if (/^(O[134]|P2PO[12]):/i.test(trimmed)) {
      await processGuestOfferToken(trimmed);
      return;
    }

    if (/^(A[134]|P2PA[12]):/i.test(trimmed)) {
      if ((createdRoom) || expectedTarget === 'answer') {
        setP2pAnswerIn(trimmed);
        await processHostAnswerToken(trimmed);
      } else {
        setLocalError(
          isEn
            ? 'This is a Guest Answer QR. The Host must scan it on Step 2.'
            : 'هذا باركود رد الضيف — يجب أن يمسحه المضيف في الخطوة 2.'
        );
      }
      return;
    }

    if (expectedTarget === 'answer') {
      setP2pAnswerIn(trimmed);
      await processHostAnswerToken(trimmed);
    } else {
      await processGuestOfferToken(trimmed);
    }
  };

  onCameraDecodedRef.current = (decodedText, target) => {
    void handleDecodedQrPayload(decodedText, target);
  };

  // Start / Stop Live Camera QR Scanner whenever scanTarget toggles
  useEffect(() => {
    if (!scanTarget) {
      void stopCameraScanner();
      return;
    }

    let cancelled = false;
    scanHandledRef.current = false;
    setScannerStatus(isEn ? 'Starting camera...' : 'جارٍ تشغيل الكاميرا...');

    const startTimer = window.setTimeout(() => {
      if (cancelled || !mountedRef.current) return;
      const el = document.getElementById('lan-qr-camera-box');
      if (!el) return;

      const startScannerPass = async (useNativeDetector: boolean) => {
        const scanner = new Html5Qrcode('lan-qr-camera-box', {
          verbose: false,
          formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
          useBarCodeDetectorIfSupported: useNativeDetector,
        });
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: 'environment' },
          {
            fps: 12,
            qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
              const edge = Math.max(
                120,
                Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.78)
              );
              return { width: edge, height: edge };
            },
          },
          (decodedText) => {
            if (cancelled || scanHandledRef.current) return;
            scanHandledRef.current = true;
            const target = scanTarget;
            setScanTarget(null);
            setScannerStatus(null);
            void stopCameraScanner().then(() => {
              if (!mountedRef.current) return;
              onCameraDecodedRef.current(decodedText, target);
            });
          },
          () => {
            // Ignore per-frame misses
          }
        );
      };

      void startScannerPass(true)
        .catch(async () => {
          if (cancelled || !mountedRef.current) throw new Error('cancelled');
          await stopCameraScanner();
          return startScannerPass(false);
        })
        .then(() => {
          if (!cancelled && mountedRef.current) {
            setScannerStatus(
              isEn ? 'Point camera at your friend’s QR code' : 'وجّه الكاميرا نحو باركود هاتف صديقك'
            );
          }
        })
        .catch((err) => {
          if (!cancelled && mountedRef.current) {
            setScanTarget(null);
            setScannerStatus(null);
            const rawMsg = err instanceof Error ? err.message : String(err || '');
            const isInsecure =
              typeof window !== 'undefined' &&
              !window.isSecureContext &&
              window.location.hostname !== 'localhost' &&
              window.location.hostname !== '127.0.0.1';
            setLocalError(
              isInsecure
                ? isEn
                  ? 'Camera requires HTTPS on phones. Use "Scan from Screenshot" or open via HTTPS.'
                  : 'فتح الكاميرا على الهاتف يتطلب رابط HTTPS. استخدم "مسح من لقطة شاشة" أو افتح اللعبة عبر HTTPS.'
                : /NotAllowed|Permission|denied/i.test(rawMsg)
                  ? isEn
                    ? 'Camera permission denied. Allow camera in browser settings, or use "Scan from Screenshot".'
                    : 'تم رفض إذن الكاميرا. اسمح بالكاميرا من إعدادات المتصفح أو اضغط "فحص الكاميرا والأذونات" بالأعلى.'
                  : isEn
                    ? 'Camera blocked or unavailable. Use "Scan from Screenshot" or Manual Paste.'
                    : 'تعذر فتح الكاميرا. يمكنك استخدام "مسح من لقطة شاشة" أو اللصق اليدوي.'
            );
          }
        });
    }, 60);

    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
      void stopCameraScanner();
    };
  }, [scanTarget]);

  const handleScanImageFile = async (e: ChangeEvent<HTMLInputElement>, target: 'offer' | 'answer') => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    onClearError();
    setLocalError(null);
    setLocalNotice(null);
    try {
      const decodedText = await decodeQrFromImageFile(file);
      if (!mountedRef.current) return;
      await handleDecodedQrPayload(decodedText, target);
    } catch {
      if (mountedRef.current) {
        setLocalError(
          isEn
            ? 'No QR code found in this image. Make sure the whole QR code is clearly visible.'
            : 'لم يتم العثور على باركود واضح في هذه الصورة. تأكد أن كامل المربع ظاهر.'
        );
      }
    }
  };

  const handleStartCreatedRoomNow = () => {
    if (!createdRoom) return;
    onClearError();
    client.startMatch(createdRoom.mapTheme, createdRoom.durationSec, createdRoom.arenaLayout);
  };

  const handleRoomFriendAdd = async (targetSocialId: string, targetName: string) => {
    if (!onAddRoomFriend) return;
    setRoomFriendBusyId(targetSocialId);
    const res = await onAddRoomFriend(targetSocialId, targetName);
    setRoomFriendBusyId(null);
    setRoomFriendFeedback({ ok: res.ok, text: res.message });
    window.setTimeout(() => setRoomFriendFeedback(null), 4000);
  };

  const handleRoomFriendAccept = async (fromSocialId: string) => {
    if (!onAcceptRoomFriend) return;
    setRoomFriendBusyId(fromSocialId);
    await onAcceptRoomFriend(fromSocialId);
    setRoomFriendBusyId(null);
    setRoomFriendFeedback({
      ok: true,
      text: isEn ? 'Friend request accepted!' : 'تم قبول طلب الصداقة وأصبحتم أصدقاء!',
    });
    window.setTimeout(() => setRoomFriendFeedback(null), 3500);
  };

  const renderRoomMembersBox = (room: LanRoomInfo, waitingHint: string) => {
    const members = room.members && room.members.length > 0 ? room.members : [];
    const myCid = client.getClientId();
    return (
      <div className="rounded-xl bg-[#111827] border border-white/10 p-3 space-y-2 text-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-slate-200 font-bold min-w-0">
            <Users className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="truncate">
              {isEn ? 'Players in Room' : 'اللاعبون في الغرفة'}
            </span>
          </div>
          <span className="font-mono-nums font-black text-emerald-300 shrink-0">
            {room.playerCount}/{room.maxPlayers}
          </span>
        </div>

        {members.length > 0 ? (
          <div className="space-y-1.5">
            {members.map((m) => {
              const isSelf =
                m.clientId === myCid || (Boolean(mySocialId) && m.socialId === mySocialId);
              const sid = !isSelf ? m.socialId : undefined;
              const isFriend = Boolean(sid && friendIds?.has(sid));
              const isIncoming = Boolean(sid && incomingRequestIds?.has(sid));
              const isOutgoing = Boolean(sid && outgoingRequestIds?.has(sid));
              const isBusy = Boolean(sid && roomFriendBusyId === sid);
              return (
                <div
                  key={m.clientId}
                  className="rounded-lg bg-[#080d16] border border-white/10 px-2.5 py-1.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        m.role === 'host' ? 'bg-amber-400' : 'bg-emerald-400'
                      }`}
                    />
                    <span className="font-black text-white truncate">{m.name}</span>
                    <span className="px-1.5 py-0.5 rounded bg-white/8 text-[9px] font-bold text-slate-300 shrink-0">
                      {isSelf
                        ? isEn ? 'You' : 'أنت'
                        : m.role === 'host'
                          ? isEn ? 'Host' : 'مضيف'
                          : isEn ? 'Player' : 'لاعب'}
                    </span>
                    {m.socialId && (
                      <span dir="ltr" className="text-[10px] font-mono-nums text-slate-400 shrink-0">
                        ID: {m.socialId}
                      </span>
                    )}
                  </div>

                  {sid && (
                    <div className="shrink-0">
                      {isFriend ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-black text-emerald-300">
                          <UserCheck className="w-3 h-3" />
                          <span>{isEn ? 'Friend' : 'صديق'}</span>
                        </span>
                      ) : isIncoming && onAcceptRoomFriend ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleRoomFriendAccept(sid)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] font-black cursor-pointer"
                        >
                          {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                          <span>{isEn ? 'Accept' : 'قبول الصداقة'}</span>
                        </button>
                      ) : isOutgoing ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-[10px] font-bold text-amber-300">
                          <Clock className="w-3 h-3" />
                          <span>{isEn ? 'Sent' : 'تم الإرسال'}</span>
                        </span>
                      ) : onAddRoomFriend ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleRoomFriendAdd(sid, m.name)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/45 text-sky-200 text-[10px] font-black cursor-pointer"
                        >
                          {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <UserPlus className="w-3 h-3" />}
                          <span>{isEn ? 'Add Friend' : 'إضافة صديق'}</span>
                        </button>
                      ) : null}
                    </div>
                  )}
                </div>
              );
            })}
            {room.playerCount < room.maxPlayers && (
              <div className="text-[11px] text-slate-400 pt-0.5">{waitingHint}</div>
            )}
          </div>
        ) : (
          <div className="text-slate-300 font-bold">
            {room.hostName}
            {room.guestName ? ` · ${room.guestName}` : ` (${waitingHint})`}
          </div>
        )}

        {roomFriendFeedback && (
          <div
            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
              roomFriendFeedback.ok
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                : 'bg-red-500/15 text-red-300 border border-red-400/30'
            }`}
          >
            {roomFriendFeedback.text}
          </div>
        )}
      </div>
    );
  };

  const renderMatchConfigFields = (isHostMode: boolean) => {
    if (!isHostMode) return null;
    return (
      <>
        <div className="space-y-1.5">
          <label htmlFor="lan-room-name-input" className="text-xs font-bold text-slate-300">
            {isEn ? 'Room Name:' : 'اسم الغرفة:'}
          </label>
          <input
            id="lan-room-name-input"
            type="text"
            maxLength={26}
            value={roomName}
            onChange={(e) => setRoomName(e.target.value)}
            className="w-full rounded-xl bg-[#070b13] border border-white/15 px-3.5 py-2 text-xs font-bold text-white focus:border-sky-400 outline-none"
            placeholder={isEn ? 'Room Name' : 'اسم الغرفة'}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label htmlFor="lan-map-theme-select" className="text-[11px] font-bold text-slate-300">
              {isEn ? 'Arena Theme:' : 'تصميم الملعب:'}
            </label>
            <select
              id="lan-map-theme-select"
              value={mapTheme}
              onChange={(e) => setMapTheme(e.target.value as ArenaThemeId)}
              className="w-full rounded-xl bg-[#070b13] border border-white/15 px-3 py-2 text-xs font-bold text-white outline-none focus:border-sky-400 cursor-pointer"
            >
              {(Object.keys(themeLabels) as ArenaThemeId[]).map((thm) => (
                <option key={thm} value={thm}>
                  {themeLabels[thm]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="lan-arena-layout-select" className="text-[11px] font-bold text-slate-300">
              {isEn ? 'Arena Layout:' : 'هندسة الملعب:'}
            </label>
            <select
              id="lan-arena-layout-select"
              value={arenaLayout}
              onChange={(e) => setArenaLayout(e.target.value as ArenaLayoutId)}
              className="w-full rounded-xl bg-[#070b13] border border-white/15 px-3 py-2 text-xs font-bold text-white outline-none focus:border-sky-400 cursor-pointer"
            >
              {ARENA_LAYOUTS.map((lay) => (
                <option key={lay.id} value={lay.id}>
                  {lay.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="lan-match-size-select" className="text-[11px] font-bold text-slate-300">
              {isEn ? 'Match Size:' : 'حجم المباراة:'}
            </label>
            <select
              id="lan-match-size-select"
              value={matchSize}
              onChange={(e) => {
                const sz = e.target.value as MatchSizeId;
                setMatchSize(sz);
                if (sz !== '1v1') setBotFill(false);
              }}
              className="w-full rounded-xl bg-[#070b13] border border-white/15 px-3 py-2 text-xs font-bold text-white outline-none focus:border-sky-400 cursor-pointer"
            >
              {(Object.keys(sizeLabels) as MatchSizeId[]).map((sz) => (
                <option key={sz} value={sz}>
                  {sizeLabels[sz]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="lan-match-duration-select" className="text-[11px] font-bold text-slate-300">
              {isEn ? 'Duration:' : 'مدة المباراة:'}
            </label>
            <select
              id="lan-match-duration-select"
              value={durationSec}
              onChange={(e) => setDurationSec(Number(e.target.value))}
              className="w-full rounded-xl bg-[#070b13] border border-white/15 px-3 py-2 text-xs font-bold text-white outline-none focus:border-sky-400 cursor-pointer"
            >
              <option value={180}>{isEn ? '3 Minutes' : '3 دقائق'}</option>
              <option value={300}>{isEn ? '5 Minutes' : '5 دقائق'}</option>
              <option value={600}>{isEn ? '10 Minutes' : '10 دقائق'}</option>
            </select>
          </div>
        </div>

        {matchSize === '1v1' && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[#070b13] border border-white/10 px-3.5 py-2">
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-white">
                {isEn ? 'Fill Empty Slots with AI Bots' : 'ملء الأماكن الشاغرة ببوتات ذكية'}
              </div>
              <div className="text-[10px] text-slate-400">
                {isEn ? 'Add automated rival if playing solo' : 'إضافة خصم آلي إذا كنت تلعب لوحدك'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBotFill((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-black border cursor-pointer ${
                botFill
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : 'bg-[#111827] text-slate-300 border-white/15'
              }`}
            >
              {botFill ? (isEn ? 'Enabled' : 'مفعّل') : (isEn ? 'Disabled' : 'معطّل')}
            </button>
          </div>
        )}
      </>
    );
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#060911]/86 safe-area-modal-backdrop overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Offline QR Multiplayer' : 'اللعب الجماعي عبر الباركود أوفلاين'}
    >
      <div
        id="lan-qr-file-probe"
        aria-hidden="true"
        className="fixed -left-[9999px] top-0 w-[320px] h-[320px] opacity-0 pointer-events-none overflow-hidden"
      />
      <input
        ref={fileInputOfferRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleScanImageFile(e, 'offer')}
      />
      <input
        ref={fileInputAnswerRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleScanImageFile(e, 'answer')}
      />

      <div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#0b101c] p-2.5 sm:p-4 shadow-2xl max-h-[calc(var(--vp-h,100dvh)-0.75rem)] flex flex-col overflow-hidden">
        <ScrollSliderPanel className="flex-1 min-h-0" contentClassName="p-0.5 sm:p-1" isEn={isEn}>
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3 mb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-300">
              {lanTransport === 'wifi' ? <Wifi className="w-5 h-5" /> : <QrCode className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-[clamp(0.875rem,2.4vw,1.125rem)] font-black text-white">
                {isEn ? 'Offline LAN Multiplayer (Zero Internet)' : 'اللعب الجماعي أوفلاين LAN (بدون إنترنت)'}
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-400">
                <span className={connected ? 'text-emerald-300' : 'text-amber-300'}>
                  {connected
                    ? isEn ? 'Local LAN Connected' : 'متصل بالشبكة المحلية أوفلاين'
                    : isEn ? 'Ready · Zero Internet' : 'جاهز للربط بدون إنترنت'}
                </span>
                {pingMs > 0 && (
                  <>
                    <span>·</span>
                    <span className="font-mono-nums text-sky-300">{pingMs} ms</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (diagOpen) setDiagOpen(false);
                else void runDiagnostics();
              }}
              className="px-2.5 h-9 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Activity className="w-3.5 h-3.5 text-sky-400" />
              <span>{isEn ? 'Check Camera & Perms' : 'فحص الكاميرا والأذونات'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void stopCameraScanner();
                setScanTarget(null);
                setScannerStatus(null);
                setP2pAnswerIn('');
                setP2pOfferIn('');
                setLocalError(null);
                setLocalNotice(null);
                setDiagOpen(false);
                onClearError();
                onClose();
              }}
              aria-label={isEn ? 'Close' : 'إغلاق'}
              className="w-9 h-9 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Diagnostic Panel (Zero Cloud/Internet) */}
        {diagOpen && (
          <div className="mb-3 rounded-xl bg-[#0a1324] border border-sky-400/40 p-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="font-black text-sky-300 flex items-center gap-1.5">
                <Activity className="w-4 h-4" />
                <span>{isEn ? 'Offline Permissions & Hardware' : 'تقرير الأذونات والوضع المحلي'}</span>
              </div>
              <button
                type="button"
                disabled={diagBusy}
                onClick={() => void runDiagnostics()}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/18 text-[11px] font-bold text-slate-200 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${diagBusy ? 'animate-spin' : ''}`} />
                <span>{isEn ? 'Re-check' : 'إعادة الفحص'}</span>
              </button>
            </div>
            {diagReport ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                <div className="rounded-lg bg-[#070b14] border border-white/10 px-2.5 py-1.5 flex justify-between gap-2">
                  <span className="text-slate-400">{isEn ? 'Camera:' : 'إذن الكاميرا:'}</span>
                  <span className="text-sky-200 font-bold">{diagReport.cameraPerm}</span>
                </div>
                <div className="rounded-lg bg-[#070b14] border border-white/10 px-2.5 py-1.5 flex justify-between gap-2">
                  <span className="text-slate-400">{isEn ? 'Notifications:' : 'إذن الإشعارات:'}</span>
                  <span className="text-sky-200 font-bold">{diagReport.notifPerm}</span>
                </div>
                <div className="sm:col-span-2 rounded-lg bg-[#070b14] border border-white/10 px-2.5 py-1.5 flex justify-between gap-2">
                  <span className="text-slate-400">{isEn ? 'LAN Mode:' : 'وضع الشبكة المحلية:'}</span>
                  <span className="text-emerald-300 font-bold">{diagReport.localModeNote}</span>
                </div>
              </div>
            ) : (
              <div className="py-2 text-center text-slate-300 font-bold">
                {isEn ? 'Checking permissions...' : 'جارٍ فحص الأذونات...'}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => void requestCameraPermTest()}
                className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-emerald-200 text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{isEn ? 'Allow Camera' : 'تفعيل إذن الكاميرا'}</span>
              </button>
              <button
                type="button"
                onClick={() => void requestNotificationPerm()}
                disabled={notifPermState === 'granted'}
                className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-50 border border-amber-400/45 text-amber-200 text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>
                  {notifPermState === 'granted'
                    ? isEn ? 'Notifications On' : 'الإشعارات مفعّلة'
                    : isEn ? 'Allow Notifications' : 'تفعيل إذن الإشعارات'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Player Nickname + Garage Shortcut */}
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-[#111827] border border-white/10 px-3.5 py-2">
          <label htmlFor="lan-nickname" className="text-xs font-bold text-slate-300 whitespace-nowrap">
            {isEn ? 'Nickname:' : 'اسمك:'}
          </label>
          <input
            id="lan-nickname"
            type="text"
            maxLength={18}
            value={settings.playerName}
            onChange={(e) => onUpdateSettings({ playerName: e.target.value })}
            className="flex-1 min-w-[140px] rounded-lg bg-[#080d16] border border-white/15 px-3 py-1.5 text-xs font-bold text-white focus:border-sky-400 outline-none"
            placeholder={isEn ? 'Enter your nickname' : 'اكتب اسمك هنا'}
          />
          {onOpenGarage && (
            <button
              type="button"
              onClick={onOpenGarage}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/18 hover:bg-sky-500/28 border border-sky-400/45 text-xs font-black text-sky-200 cursor-pointer whitespace-nowrap"
            >
              <Palette className="w-3.5 h-3.5 text-sky-400" />
              <span>{isEn ? 'Customize My Car' : 'تخصيص سيارتي'}</span>
            </button>
          )}
        </div>

        {/* Error / Notice Banners */}
        {(errorMsg || localError) && (
          <div className="mb-3 rounded-xl bg-red-500/15 border border-red-400/50 px-3.5 py-2 text-xs font-bold text-red-200 flex items-center justify-between gap-2">
            <span>{localError || errorMsg}</span>
            <button
              type="button"
              onClick={() => {
                setLocalError(null);
                onClearError();
              }}
              className="text-red-100 underline cursor-pointer shrink-0"
            >
              {isEn ? 'Dismiss' : 'إخفاء'}
            </button>
          </div>
        )}
        {localNotice && (
          <div className="mb-3 rounded-xl bg-emerald-500/15 border border-emerald-400/45 px-3.5 py-2 text-xs font-bold text-emerald-200 flex items-center justify-between gap-2">
            <span>{localNotice}</span>
            <button
              type="button"
              onClick={() => setLocalNotice(null)}
              className="text-emerald-100 underline cursor-pointer shrink-0"
            >
              {isEn ? 'OK' : 'حسناً'}
            </button>
          </div>
        )}

        {/* Active Live Camera QR Scanner Overlay */}
        {scanTarget && (
          <div
            data-gp-scope="1"
            data-gp-back-mode="close-button"
            className="mb-3 rounded-2xl bg-[#070b13] border-2 border-sky-400 p-3 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-black text-sky-300">
                <Camera className="w-4 h-4" />
                <span>
                  {scanTarget === 'offer'
                    ? isEn
                      ? 'Scan Host Room QR'
                      : 'امسح باركود غرفة المضيف'
                    : isEn
                      ? 'Scan Guest Answer QR'
                      : 'امسح باركود رد صديقك'}
                </span>
              </div>
              <button
                type="button"
                data-gp-close="1"
                onClick={() => {
                  setScanTarget(null);
                  setScannerStatus(null);
                  void stopCameraScanner();
                }}
                className="px-2.5 py-1 rounded-lg bg-red-500/20 text-red-200 text-xs font-bold cursor-pointer"
              >
                {isEn ? 'Cancel' : 'إلغاء'}
              </button>
            </div>
            <div
              id="lan-qr-camera-box"
              className="w-full max-w-[300px] min-h-[180px] mx-auto overflow-hidden rounded-xl border border-white/15 bg-black"
            />
            {scannerStatus && (
              <div className="text-center text-[11px] font-bold text-slate-300">{scannerStatus}</div>
            )}
          </div>
        )}

        {/* ================= STATE 1: GUEST WAITING LOBBY ================= */}
        {joinedRoom ? (
          <div data-testid="guest-waiting-lobby" className="space-y-3">
            <div className="rounded-2xl bg-[#0e1a2e] border-2 border-sky-400/60 p-4 text-center space-y-2.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-xs font-black text-emerald-300">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>
                  {isEn
                    ? 'In Room! Waiting for host to start...'
                    : 'أنت الآن داخل الغرفة — بانتظار المضيف لبدء المباراة...'}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="text-base sm:text-lg font-black text-white">{joinedRoom.name}</span>
                <span className="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/45 text-[11px] font-black text-sky-200 font-mono-nums">
                  {sizeLabels[joinedRoom.matchSize] ?? joinedRoom.matchSize}
                </span>
              </div>

              <div className="text-xs font-bold text-slate-300">
                {isEn ? 'Host:' : 'المضيف:'} <span className="text-white">{joinedRoom.hostName}</span> · {themeLabels[joinedRoom.mapTheme]}
              </div>
            </div>

            {renderRoomMembersBox(
              joinedRoom,
              isEn ? 'Waiting for more players or host to start...' : 'بانتظار بدء المباراة من المضيف...'
            )}

            <div className="flex flex-wrap items-center gap-2">
              {onOpenGarage && (
                <button
                  type="button"
                  onClick={onOpenGarage}
                  className="flex-1 min-w-[160px] py-2.5 px-4 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-100 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Palette className="w-4 h-4 text-sky-300" />
                  <span>{isEn ? 'Customize Car While Waiting' : 'تخصيص سيارتي أثناء الانتظار'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onLeaveJoinedRoom ?? onCancelCreatedRoom}
                className="py-2.5 px-4 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-400/40 text-red-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isEn ? 'Leave Room' : 'مغادرة الغرفة'}</span>
              </button>
            </div>
          </div>
        ) : isP2PHost && createdRoom ? (
          /* ================= STATE 2: HOST ACTIVE OFFLINE QR P2P ROOM ================= */
          <div className="space-y-3.5">
            <div className="rounded-2xl bg-[#0e1a2e] border-2 border-amber-400/60 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/45 text-xs font-black text-emerald-300">
                  <Radio className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Offline Hotspot QR Room' : 'غرفة أوفلاين بالباركود (بدون إنترنت)'}</span>
                </div>
                <span className="text-xs font-bold text-sky-200">
                  {createdRoom.name} · {sizeLabels[createdRoom.matchSize] ?? createdRoom.matchSize} · {themeLabels[createdRoom.mapTheme]}
                </span>
              </div>

              {/* Step 1: Host QR Code */}
              <div className="rounded-xl bg-[#070b13] border border-amber-400/40 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-400 text-slate-950 text-xs font-black">
                      1
                    </span>
                    <span className="text-xs sm:text-sm font-black text-amber-300">
                      {isEn
                        ? 'Step 1: Let Guest scan this QR Code'
                        : 'الخطوة 1: خلّي صديقك يمسح هذا الباركود بهاتفه'}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={p2pBusy || createdRoom.playerCount >= createdRoom.maxPlayers}
                    onClick={() => void handleRegenerateHostCode()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 disabled:opacity-45 text-[11px] font-bold text-slate-300 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>{isEn ? 'Refresh QR' : 'تحديث الباركود'}</span>
                  </button>
                </div>

                {offerQrUrl ? (
                  <div className="flex flex-col items-center gap-2.5">
                    <div className="rounded-2xl bg-white p-2.5 shadow-xl">
                      <img
                        src={offerQrUrl}
                        alt={isEn ? 'Host Room QR Code' : 'باركود غرفة المضيف'}
                        className="w-36 h-36 sm:w-48 sm:h-48 max-h-[34dvh] aspect-square object-contain block"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 w-full">
                      <button
                        type="button"
                        onClick={() =>
                          void handleShareText(
                            createdRoom.name,
                            p2pOfferOut,
                            'p2p-offer-share'
                          )
                        }
                        className="py-2 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Share' : 'مشاركة'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(p2pOfferOut, 'p2p-offer')}
                        className="py-2 px-3.5 rounded-xl bg-white/10 hover:bg-white/18 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedToken === 'p2p-offer' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {copiedToken === 'p2p-offer'
                            ? isEn ? 'Copied!' : 'تم النسخ!'
                            : isEn ? 'Copy Text' : 'نسخ النص'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowManualHost((v) => !v)}
                        className="py-2 px-3 rounded-xl bg-[#121926] border border-white/15 text-slate-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform ${showManualHost ? 'rotate-180' : ''}`}
                        />
                        <span>{isEn ? 'Manual Text' : 'خيار يدوي'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="py-8 text-center text-xs font-bold text-amber-200">
                    {isEn ? 'Generating QR Code...' : 'جارٍ تجهيز باركود الغرفة...'}
                  </div>
                )}

                {showManualHost && p2pOfferOut && (
                  <textarea
                    readOnly
                    dir="ltr"
                    rows={2}
                    value={p2pOfferOut}
                    onClick={(e) => (e.target as HTMLTextAreaElement).select()}
                    className="w-full rounded-lg bg-[#0d1422] border border-amber-400/45 px-3 py-2 text-[11px] font-mono-nums text-amber-200 outline-none resize-none"
                  />
                )}
              </div>

              {/* Step 2: Scan Guest Answer QR */}
              <div className="rounded-xl bg-[#070b13] border border-emerald-400/40 p-3.5 space-y-2.5">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-400 text-slate-950 text-xs font-black">
                    2
                  </span>
                  <span className="text-xs sm:text-sm font-black text-emerald-300">
                    {isEn
                      ? 'Step 2: Scan Guest Answer QR to Connect & Start'
                      : 'الخطوة 2: امسح باركود الرد من شاشة صديقك للاتصال فوراً'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={p2pBusy}
                    onClick={() => {
                      setLocalError(null);
                      setScanTarget('answer');
                    }}
                    className="py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs sm:text-sm font-black flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                  >
                    <Camera className="w-4 h-4" />
                    <span>{isEn ? 'Scan Guest QR (Camera)' : 'مسح باركود الرد بالكاميرا'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={p2pBusy}
                    onClick={() => fileInputAnswerRef.current?.click()}
                    className="py-3 px-4 rounded-xl bg-[#132033] hover:bg-[#1a2b44] border border-emerald-400/45 text-emerald-200 text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span>{isEn ? 'Scan from Screenshot' : 'مسح من لقطة شاشة'}</span>
                  </button>
                </div>

                {showManualHost && (
                  <div className="flex flex-col sm:flex-row items-stretch gap-2 pt-1">
                    <textarea
                      dir="ltr"
                      rows={2}
                      value={p2pAnswerIn}
                      onChange={(e) => setP2pAnswerIn(e.target.value)}
                      placeholder={isEn ? 'Or paste guest answer code here' : 'أو الصق كود الرد يدوياً هنا'}
                      className="flex-1 rounded-xl bg-[#0d1422] border border-white/20 px-3 py-2 text-xs font-mono-nums text-white placeholder:text-slate-400 outline-none focus:border-emerald-400 resize-none"
                    />
                    <button
                      type="button"
                      disabled={p2pBusy || !p2pAnswerIn.trim()}
                      onClick={() => void processHostAnswerToken(p2pAnswerIn)}
                      className="sm:w-40 py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Link2 className="w-4 h-4" />
                      <span>{isEn ? 'Connect' : 'اتصال وبدء'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {renderRoomMembersBox(
              createdRoom,
              isEn ? 'Waiting for Guest QR scan' : 'بانتظار مسح باركود رد الضيف'
            )}

            <div className="flex flex-wrap items-center gap-2">
              {(createdRoom.guestName || createdRoom.playerCount > 1 || createdRoom.maxPlayers > 2) && (
                <button
                  type="button"
                  onClick={handleStartCreatedRoomNow}
                  className="flex-1 min-w-[200px] py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-black flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    {createdRoom.guestName
                      ? isEn ? 'Enter Match Now' : 'دخول المباراة الآن'
                      : isEn ? 'Enter Arena Now' : 'دخول الملعب الآن'}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setP2pOfferOut('');
                  setP2pAnswerIn('');
                  onCancelCreatedRoom();
                }}
                className="py-3 px-4 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-400/40 text-red-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isEn ? 'Cancel Room' : 'إلغاء الغرفة'}</span>
              </button>
            </div>
          </div>
        ) : isWifiHost && createdRoom ? (
          /* ================= STATE 2B: HOST ACTIVE LOCAL WI-FI LAN ROOM ================= */
          <div className="space-y-3.5">
            <div className="rounded-2xl bg-[#0e1a2e] border-2 border-emerald-400/60 p-4 space-y-2.5 text-center">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/45 text-xs font-black text-emerald-300">
                <Wifi className="w-3.5 h-3.5" />
                <span>{isEn ? 'Local Wi-Fi LAN Room Ready' : 'غرفة LAN المحلية جاهزة'}</span>
              </div>
              <div className="text-xs text-slate-300 font-bold">
                {createdRoom.name} · {sizeLabels[createdRoom.matchSize] ?? createdRoom.matchSize} · {themeLabels[createdRoom.mapTheme]}
              </div>
              <div className="flex flex-col items-center gap-1 py-1">
                <span className="text-[11px] font-bold text-slate-400">
                  {isEn ? '4-Digit Room Code (Share with friends on same Wi-Fi):' : 'كود الغرفة (أعطه لأصدقائك على نفس الواي فاي):'}
                </span>
                <div dir="ltr" className="px-4 py-1.5 rounded-xl bg-[#070b13] border border-emerald-400/50 text-2xl font-black tracking-[0.22em] text-emerald-300 font-mono-nums">
                  {createdRoom.code}
                </div>
              </div>
              {lanUrls.length > 0 && (
                <div dir="ltr" className="text-[11px] font-mono-nums text-sky-300 break-all">
                  {lanUrls[0]}
                </div>
              )}
            </div>

            {renderRoomMembersBox(
              createdRoom,
              isEn ? 'Waiting for Wi-Fi LAN players to join...' : 'بانتظار دخول اللاعبين عبر شبكة Wi-Fi المحلية...'
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleStartCreatedRoomNow}
                className="flex-1 min-w-[200px] py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-black flex items-center justify-center gap-2 cursor-pointer shadow-lg"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>
                  {createdRoom.guestName
                    ? isEn ? 'Enter Match Now' : 'دخول المباراة الآن'
                    : isEn ? 'Enter Arena Now' : 'دخول الملعب الآن'}
                </span>
              </button>
              <button
                type="button"
                onClick={onCancelCreatedRoom}
                className="py-3 px-4 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-400/40 text-red-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isEn ? 'Cancel Room' : 'إلغاء الغرفة'}</span>
              </button>
            </div>
          </div>
        ) : (
          /* ================= STATE 3: SETUP (HOTSPOT QR DIRECT OR SAME WI-FI LAN) ================= */
          <div className="space-y-3">
            {/* Transport Selector: Offline QR Hotspot Direct (no server) vs Same Wi-Fi Local LAN (Special Forces style) */}
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#070b13] border border-white/10 p-1">
              <button
                type="button"
                onClick={() => {
                  setLocalError(null);
                  setLocalNotice(null);
                  setLanTransport('qr');
                }}
                className={`py-2 px-2 rounded-lg text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  lanTransport === 'qr'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <QrCode className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{isEn ? 'Hotspot Direct QR' : 'باركود هوتسبوت مباشر'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLocalError(null);
                  setLocalNotice(null);
                  setScanTarget(null);
                  setLanTransport('wifi');
                }}
                className={`py-2 px-2 rounded-lg text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  lanTransport === 'wifi'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Wifi className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{isEn ? 'Same Wi-Fi LAN' : 'شبكة Wi-Fi المحلية'}</span>
              </button>
            </div>

            {/* Host vs Guest Role Tabs */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setLocalError(null);
                  setLocalNotice(null);
                  setScanTarget(null);
                  setRoleTab('host');
                }}
                className={`py-2.5 rounded-xl text-xs font-black border cursor-pointer ${
                  roleTab === 'host'
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                    : 'bg-[#121926] text-slate-300 border-white/10'
                }`}
              >
                {isEn ? 'Create Room (Host)' : 'إنشاء غرفة (مضيف)'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLocalError(null);
                  setLocalNotice(null);
                  setScanTarget(null);
                  setRoleTab('guest');
                }}
                className={`py-2.5 rounded-xl text-xs font-black border cursor-pointer ${
                  roleTab === 'guest'
                    ? 'bg-sky-500 text-slate-950 border-sky-400'
                    : 'bg-[#121926] text-slate-300 border-white/10'
                }`}
              >
                {isEn ? 'Join Room (Guest)' : 'دخول غرفة (ضيف)'}
              </button>
            </div>

            {lanTransport === 'wifi' ? (
              <div className="space-y-3 rounded-2xl bg-[#0c1424] border border-emerald-400/35 p-3.5">
                {typeof window !== 'undefined' && window.location.protocol === 'https:' && (
                  <div className="rounded-xl bg-amber-500/12 border border-amber-400/40 px-3 py-2 text-[11px] font-bold text-amber-200 leading-relaxed">
                    {isEn
                      ? 'Note: HTTPS sites block plain local HTTP/WS LAN servers. For instant phone-to-phone offline play without a server, switch to the "Hotspot Direct QR" tab above!'
                      : 'ملاحظة: روابط HTTPS تحجب خوادم الشبكة المحلية غير المشفرة (ws://). للعب الفوري بين هاتفين بدون إنترنت ولا خادم، استخدم تبويب "باركود هوتسبوت مباشر" بالأعلى!'}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={localHostInput}
                    onChange={(e) => setLocalHostInput(e.target.value)}
                    placeholder={isEn ? 'Host LAN IP (e.g. 192.168.43.1:3000)' : 'عنوان IP المحلي (مثل 192.168.43.1:3000)'}
                    className="flex-1 min-w-[160px] rounded-xl bg-[#070b13] border border-white/15 px-3 py-2 text-xs font-mono-nums text-white outline-none focus:border-emerald-400"
                  />
                  <button
                    type="button"
                    onClick={handleConnectManualLanIp}
                    className="px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-xs font-black cursor-pointer"
                  >
                    {isEn ? 'Connect IP' : 'اتصال'}
                  </button>
                  <button
                    type="button"
                    disabled={wifiScanBusy}
                    onClick={() => void handleScanLocalWifiServers()}
                    className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/18 text-slate-200 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${wifiScanBusy ? 'animate-spin' : ''}`} />
                    <span>{isEn ? 'Scan Wi-Fi' : 'بحث LAN'}</span>
                  </button>
                </div>

                {discoveredLanHosts.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {discoveredLanHosts.map((srv) => (
                      <button
                        key={srv.host}
                        type="button"
                        onClick={() => {
                          setLocalHostInput(srv.host);
                          client.connectLocalLanServer(srv.host);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-[11px] font-mono-nums font-bold text-emerald-200 cursor-pointer"
                      >
                        {srv.host} ({srv.roomsCount} {isEn ? 'rooms' : 'غرف'})
                      </button>
                    ))}
                  </div>
                )}

                {roleTab === 'host' ? (
                  <div className="space-y-3">
                    {renderMatchConfigFields(true)}
                    <button
                      type="button"
                      onClick={handleCreateWifiLanRoom}
                      className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-black flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                    >
                      <Wifi className="w-4 h-4" />
                      <span>{isEn ? 'Create Local Wi-Fi LAN Room' : 'إنشاء غرفة LAN محلية (كود 4 أرقام)'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        dir="ltr"
                        maxLength={6}
                        value={wifiJoinCode}
                        onChange={(e) => setWifiJoinCode(e.target.value.replace(/[^0-9a-zA-Z]/g, '').slice(0, 6))}
                        placeholder={isEn ? '4-Digit Room Code' : 'كود الغرفة (4 أرقام)'}
                        className="flex-1 rounded-xl bg-[#070b13] border border-white/15 px-3 py-2.5 text-sm font-mono-nums font-black text-white tracking-widest outline-none focus:border-sky-400"
                      />
                      <button
                        type="button"
                        onClick={() => handleJoinWifiLanRoom(wifiJoinCode)}
                        className="px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-black cursor-pointer"
                      >
                        {isEn ? 'Join Code' : 'دخول بالكود'}
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold text-slate-400">
                        {isEn ? 'Discovered Rooms on Local Network:' : 'الغرف المتاحة على الشبكة المحلية:'}
                      </div>
                      {rooms.length > 0 ? (
                        <div className="space-y-1.5 max-h-40 overflow-y-auto">
                          {rooms.map((rm) => (
                            <div
                              key={rm.code}
                              className="rounded-xl bg-[#070b13] border border-white/10 px-3 py-2 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-black text-white truncate">{rm.name}</div>
                                <div className="text-[10px] text-slate-400 font-bold truncate">
                                  {rm.hostName} · {sizeLabels[rm.matchSize] ?? rm.matchSize} · {rm.playerCount}/{rm.maxPlayers} · #{rm.code}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleJoinWifiLanRoom(rm.code, rm.wsUrl)}
                                className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-black cursor-pointer shrink-0"
                              >
                                {isEn ? 'Join' : 'انضمام'}
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="rounded-xl bg-[#070b13] border border-white/8 px-3 py-3 text-center text-[11px] font-bold text-slate-400">
                          {isEn
                            ? 'No local LAN rooms found yet. Tap "Scan Wi-Fi" or enter Host IP.'
                            : 'لا توجد غرف LAN محلية ظاهرة حالياً — اضغط "بحث LAN" أو أدخل IP المضيف.'}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : roleTab === 'host' ? (
              /* ---- OFFLINE QR: CREATE ROOM ---- */
              <div className="space-y-3">
                <div className="rounded-xl bg-[#111827] border border-sky-400/35 p-3 text-xs text-slate-200 leading-relaxed flex items-start gap-2.5">
                  <QrCode className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-sky-300">
                      {isEn ? '100% Offline Hotspot (No Internet):' : 'أوفلاين 100% بدون إنترنت ولا خادم:'}
                    </strong>{' '}
                    {isEn
                      ? 'Connect both phones to the same Hotspot, then simply scan the QR code — zero internet traffic!'
                      : 'اتصلا بنفس نقطة الاتصال (Hotspot)، ثم امسحا الباركود بالكاميرا مباشرة — اتصال محلي صافي بدون إنترنت.'}
                  </div>
                </div>
                {renderMatchConfigFields(true)}
                <button
                  type="button"
                  disabled={p2pBusy}
                  onClick={() => void handleStartP2PRoom()}
                  className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-sm font-black flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                >
                  <QrCode className="w-4 h-4" />
                  <span>
                    {p2pBusy
                      ? isEn ? 'Generating QR...' : 'جارٍ تجهيز الباركود...'
                      : isEn ? 'Create Room & Show QR Code' : 'إنشاء الغرفة وإظهار باركود الدخول'}
                  </span>
                </button>
              </div>
            ) : (
              /* ---- OFFLINE QR: GUEST SCAN OFFER QR -> SHOW ANSWER QR ---- */
              <div className="space-y-3.5 rounded-2xl bg-[#0e1726] border-2 border-sky-400/45 p-3.5">
                <div className="rounded-xl bg-[#070b13] border border-sky-400/35 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-sky-400 text-slate-950 text-xs font-black">
                        1
                      </span>
                      <span className="text-xs sm:text-sm font-black text-sky-300">
                        {isEn
                          ? 'Step 1: Scan Host Room QR Code'
                          : 'الخطوة 1: امسح باركود غرفة المضيف'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowManualGuest((v) => !v)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/8 text-[11px] font-bold text-slate-300 cursor-pointer"
                    >
                      <ChevronDown
                        className={`w-3 h-3 transition-transform ${showManualGuest ? 'rotate-180' : ''}`}
                      />
                      <span>{isEn ? 'Manual' : 'يدوي'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={p2pBusy}
                      onClick={() => {
                        setLocalError(null);
                        setScanTarget('offer');
                      }}
                      className="py-3.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-xs sm:text-sm font-black flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                    >
                      <Camera className="w-4 h-4" />
                      <span>{isEn ? 'Scan Host QR (Camera)' : 'مسح باركود المضيف بالكاميرا'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={p2pBusy}
                      onClick={() => fileInputOfferRef.current?.click()}
                      className="py-3.5 px-4 rounded-xl bg-[#132033] hover:bg-[#1a2b44] border border-sky-400/45 text-sky-200 text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <ImagePlus className="w-4 h-4" />
                      <span>{isEn ? 'Scan from Screenshot' : 'مسح من لقطة شاشة'}</span>
                    </button>
                  </div>

                  {showManualGuest && (
                    <div className="flex flex-col sm:flex-row items-stretch gap-2 pt-1">
                      <textarea
                        dir="ltr"
                        rows={2}
                        value={p2pOfferIn}
                        onChange={(e) => setP2pOfferIn(e.target.value)}
                        placeholder={isEn ? 'Or paste host code here' : 'أو الصق كود المضيف يدوياً هنا'}
                        className="flex-1 rounded-xl bg-[#0d1422] border border-white/20 px-3 py-2 text-xs font-mono-nums text-white placeholder:text-slate-400 outline-none focus:border-sky-400 resize-none"
                      />
                      <button
                        type="button"
                        disabled={p2pBusy || !p2pOfferIn.trim()}
                        onClick={() => void processGuestOfferToken(p2pOfferIn)}
                        className="sm:w-40 py-2.5 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <KeyRound className="w-4 h-4" />
                        <span>{isEn ? 'Generate QR' : 'توليد الرد'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {p2pAnswerOut && (
                  <div className="rounded-xl bg-[#070b13] border border-emerald-400/50 p-3.5 space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-400 text-slate-950 text-xs font-black">
                        2
                      </span>
                      <span className="text-xs sm:text-sm font-black text-emerald-300">
                        {isEn
                          ? 'Step 2: Show this QR Code to the Host'
                          : 'الخطوة 2: خلّي المضيف يمسح هذا الباركود لبدء اللعب'}
                      </span>
                    </div>

                    {answerQrUrl && (
                      <div className="flex flex-col items-center gap-2.5">
                        <div className="rounded-2xl bg-white p-2.5 shadow-xl">
                          <img
                            src={answerQrUrl}
                            alt={isEn ? 'Guest Answer QR Code' : 'باركود رد الضيف'}
                            className="w-36 h-36 sm:w-48 sm:h-48 max-h-[34dvh] aspect-square object-contain block"
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-2 w-full">
                          <button
                            type="button"
                            onClick={() =>
                              void handleShareText(
                                'Answer Code',
                                p2pAnswerOut,
                                'p2p-answer-share'
                              )
                            }
                            className="py-2 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>{isEn ? 'Share' : 'مشاركة'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopy(p2pAnswerOut, 'p2p-answer')}
                            className="py-2 px-3.5 rounded-xl bg-white/10 hover:bg-white/18 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {copiedToken === 'p2p-answer' ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {copiedToken === 'p2p-answer'
                                ? isEn ? 'Copied!' : 'تم النسخ!'
                                : isEn ? 'Copy Text' : 'نسخ النص'}
                            </span>
                          </button>
                        </div>
                      </div>
                    )}

                    {showManualGuest && (
                      <textarea
                        readOnly
                        dir="ltr"
                        rows={2}
                        value={p2pAnswerOut}
                        onClick={(e) => (e.target as HTMLTextAreaElement).select()}
                        className="w-full rounded-lg bg-[#0d1422] border border-emerald-400/45 px-3 py-2 text-[11px] font-mono-nums text-emerald-200 outline-none resize-none"
                      />
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        </ScrollSliderPanel>
      </div>
    </div>
  );
}
