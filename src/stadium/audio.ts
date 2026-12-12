/**
 * Stadium Audio System:
 * - Studio DynamicsCompressorNode master SFX bus preventing clipping or harsh peaks.
 * - Isolated lag-proof Pre-Baked Stereo Music Engine (OfflineAudioContext -> native AudioBufferSourceNode)
 *   so music NEVER crackles, skips, or distorts even when graphics drop to low FPS.
 * - Real seamless racing WAV engine loops (/audio/engine-low.wav, engine-mid.wav, engine-high.wav)
 *   with dynamic RPM lowpass exhaust opening, mechanical sequential gearshifts & turbo flutter.
 * - Realistic layered rocket boost afterburner roar + supersonic boom crack.
 * - Clean acoustic Rocket League ball impacts (no cartoon triangle boings!) & metallic goalpost clang.
 * - Pneumatic suspension jump & directional jet-slice flip, realistic boost canisters, and real crowd countdowns.
 */
import { BallImpactKind } from './ball';
import { GoalExplosionId } from './types';

export type MusicMode = 'menu' | 'match' | 'off';

const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

// Menu Lounge Groove (116 BPM, 8 bars): Fmaj9 -> Em7 -> Dm9 -> Cmaj9
const MENU_CHORDS: number[][] = [
  [53, 60, 64, 67, 69], // Fmaj9
  [52, 59, 62, 67, 71], // Em7
  [50, 57, 60, 64, 69], // Dm9
  [48, 55, 59, 62, 67], // Cmaj9
];
const MENU_BASS_ROOTS = [41, 40, 38, 36]; // F2, E2, D2, C2
const MENU_ARP_PATTERNS: number[][] = [
  [69, 72, 76, 79, 76, 72, 69, 67],
  [67, 71, 74, 79, 74, 71, 67, 64],
  [69, 72, 76, 77, 76, 72, 69, 65],
  [67, 71, 72, 76, 74, 72, 71, 67],
];
const MENU_LEAD_MELODY: number[] = [
  0, 0, 76, 0, 0, 0, 79, 0,  0, 0, 76, 0, 74, 0, 72, 0,
  0, 0, 74, 0, 0, 0, 79, 0,  0, 0, 74, 0, 71, 0, 0, 0,
  0, 0, 72, 0, 0, 0, 76, 0,  0, 0, 79, 0, 77, 0, 76, 0,
  74, 0, 0, 0, 72, 0, 0, 0,  0, 0, 71, 0, 72, 0, 0, 0,
];

// High-Energy In-Game Rocket Stadium Anthem (130 BPM, 16 bars: Build -> Drop): Am9 -> Fmaj9 -> Cmaj7 -> G6
const MATCH_CHORDS: number[][] = [
  [57, 64, 67, 72, 76], // Am9
  [53, 60, 64, 69, 72], // Fmaj9
  [48, 55, 59, 64, 67], // Cmaj7
  [55, 62, 67, 71, 74], // G6
];
const MATCH_BASS_ROOTS = [33, 29, 36, 31]; // A1, F1, C2, G1
const MATCH_DROP_LEAD: number[] = [
  // Bar 1 (Am)
  76, 0, 79, 0, 84, 0, 83, 0,  79, 0, 76, 0, 72, 0, 76, 0,
  // Bar 2 (F)
  79, 0, 81, 0, 84, 0, 88, 0,  84, 0, 81, 0, 79, 0, 76, 0,
  // Bar 3 (C)
  79, 0, 83, 0, 84, 0, 88, 0,  91, 0, 88, 0, 84, 0, 79, 0,
  // Bar 4 (G)
  76, 0, 79, 0, 83, 0, 86, 0,  84, 0, 83, 0, 79, 0, 74, 0,
];

export class StadiumAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private crowdGain: GainNode | null = null;
  private crowdFilter: BiquadFilterNode | null = null;

  // Isolated Lag-Proof Pre-Baked Music Bus (bypasses SFX compressor so explosions never distort music)
  private musicMasterGain: GainNode | null = null;
  private musicDuckGain: GainNode | null = null;
  private musicBusFilter: BiquadFilterNode | null = null;
  private musicLimiter: DynamicsCompressorNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private musicMode: MusicMode = 'off';
  private musicEnabled = true;
  private musicMenuBuffer: AudioBuffer | null = null;
  private musicMatchBuffer: AudioBuffer | null = null;
  private musicMenuRendering = false;
  private musicMatchRendering = false;
  private activeMusicSrc: AudioBufferSourceNode | null = null;
  private activeMusicSrcMode: MusicMode = 'off';

  // Continuous smooth ball-on-turf roll rumble
  private rollFilter: BiquadFilterNode | null = null;
  private rollGain: GainNode | null = null;
  private lastRollSpeed = 0;

  // Real Sports/Racing Car Engine WAV loops + Dynamic Exhaust Filter + Boost Jet + Tire Brake
  private engineFilter: BiquadFilterNode | null = null;
  private enginePresence: BiquadFilterNode | null = null;
  private engineWarmLp: BiquadFilterNode | null = null;
  private engineLowSrc: AudioBufferSourceNode | null = null;
  private engineLowGain: GainNode | null = null;
  private engineMidSrc: AudioBufferSourceNode | null = null;
  private engineMidGain: GainNode | null = null;
  private engineHighSrc: AudioBufferSourceNode | null = null;
  private engineHighGain: GainNode | null = null;

  private boostSampleSrc: AudioBufferSourceNode | null = null;
  private boostSampleGain: GainNode | null = null;
  private boostNoiseSrc: AudioBufferSourceNode | null = null;
  private boostNoiseFilter: BiquadFilterNode | null = null;
  private boostNoiseGain: GainNode | null = null;
  private brakeSampleSrc: AudioBufferSourceNode | null = null;
  private brakeSampleGain: GainNode | null = null;

  // Reusable noise buffer for zero-GC impacts/whooshes
  private sharedNoiseBuf: AudioBuffer | null = null;

  // Real Downloaded Crowd & SFX AudioBuffers
  private goalCheerBuffer: AudioBuffer | null = null;
  private crowdWaveBuffer: AudioBuffer | null = null;
  private crowdRoarBuffer: AudioBuffer | null = null;
  private crowdYellBuffer: AudioBuffer | null = null;
  private ballKickBuffer: AudioBuffer | null = null;
  private ballHitHardBuffer: AudioBuffer | null = null;
  private ballBounceBuffer: AudioBuffer | null = null;
    private goalExplosionBuffer: AudioBuffer | null = null;
  private demoExplosionBuffer: AudioBuffer | null = null;
  private jumpSfxBuffer: AudioBuffer | null = null;
  private flipSfxBuffer: AudioBuffer | null = null;
  private boostPickupBuffer: AudioBuffer | null = null;
  private supersonicBoomBuffer: AudioBuffer | null = null;
  private whistleBuffer: AudioBuffer | null = null;
  private hornBuffer: AudioBuffer | null = null;
  private crowdCount3Buffer: AudioBuffer | null = null;
  private crowdCount2Buffer: AudioBuffer | null = null;
  private crowdCount1Buffer: AudioBuffer | null = null;
  private activeCheerSrc: AudioBufferSourceNode | null = null;
  private activeTransientNodes = new Set<AudioScheduledSourceNode>();

  private samplesLoaded = false;
  private samplesLoading = false;

  // Smooth synth fallback while audio files decode
  private fallbackOsc: OscillatorNode | null = null;
  private fallbackGain: GainNode | null = null;
  private fallbackFilter: BiquadFilterNode | null = null;

  private boostActiveState = false;
  private brakingSkidState = false;
  private loopsMuted = true;
  private lastSpeedKmh = 0;
  private lastAppliedSpeed = -1;
  private lastAppliedActive = false;
  private currentGear = 1;
  private lastGearShiftAt = 0;
  private lastBallImpactAt = 0;
  private lastCarBumpAt = 0;
  private lastCarLandAt = 0;
  private lastSupersonicAt = 0;
  private lastJumpFlipAt = 0;
  private lastBoostPickupAt = 0;
  private lastNearGoalCheerAt = 0;
  private enabled = false;
  private sfxVolume = 1.0;
  private engineVolume = 1.0;
  private crowdVolume = 1.0;
  private musicVolume = 1.0;
  private sfxBusGain: GainNode | null = null;
  private engineBusGain: GainNode | null = null;
  private crowdBusGain: GainNode | null = null;

  private ensureContext() {
    if (this.ctx) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      // 'playback' gives a slightly larger hardware audio buffer so graphics spikes never crackle audio
      this.ctx = new AudioCtx({ latencyHint: 'playback' });
    } catch {
      this.ctx = new AudioCtx();
    }

    this.ctx.onstatechange = () => {
      if (this.ctx && this.ctx.state === 'running') {
        this.syncMusicGain();
        if (this.samplesLoaded) {
          this.applyCarSpeedMix(this.lastSpeedKmh);
        }
      }
    };

    // SFX / Engine / Crowd Compressor + Limiter Bus (prevents clipping during lag spikes or big hits)
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -8;
    this.compressor.knee.value = 10;
    this.compressor.ratio.value = 8.0;
    this.compressor.attack.value = 0.002;
    this.compressor.release.value = 0.14;
    this.compressor.connect(this.ctx.destination);

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0;
    this.masterGain.connect(this.compressor);

    this.sfxBusGain = this.ctx.createGain();
    this.sfxBusGain.gain.value = this.sfxVolume;
    this.sfxBusGain.connect(this.masterGain);

    this.engineBusGain = this.ctx.createGain();
    this.engineBusGain.gain.value = this.engineVolume;
    this.engineBusGain.connect(this.masterGain);

    this.crowdBusGain = this.ctx.createGain();
    this.crowdBusGain.gain.value = this.crowdVolume;
    this.crowdBusGain.connect(this.masterGain);

    // Completely Isolated Music Bus -> Dedicated Limiter -> Destination
    // Ensures heavy SFX/Explosions & GPU lag can NEVER pump, squash, or distort the music!
    this.musicBusFilter = this.ctx.createBiquadFilter();
    this.musicBusFilter.type = 'lowpass';
    this.musicBusFilter.frequency.value = 16500;
    this.musicBusFilter.Q.value = 0.4;

    this.musicDuckGain = this.ctx.createGain();
    this.musicDuckGain.gain.value = 1.0;

    this.musicLimiter = this.ctx.createDynamicsCompressor();
    this.musicLimiter.threshold.value = -3.5;
    this.musicLimiter.knee.value = 4;
    this.musicLimiter.ratio.value = 12;
    this.musicLimiter.attack.value = 0.002;
    this.musicLimiter.release.value = 0.12;

    this.musicMasterGain = this.ctx.createGain();
    this.musicMasterGain.gain.value = 0;

    this.musicBusFilter.connect(this.musicDuckGain);
    this.musicDuckGain.connect(this.musicLimiter);
    this.musicLimiter.connect(this.musicMasterGain);
    this.musicMasterGain.connect(this.ctx.destination);

    // Synthetic Stereo Stadium Convolution Reverb (early dome slap reflections + warm decay)
    const sr = this.ctx.sampleRate;
    const irLen = Math.floor(sr * 1.1);
    const irBuf = this.ctx.createBuffer(2, irLen, sr);
    for (let ch = 0; ch < 2; ch++) {
      const ir = irBuf.getChannelData(ch);
      let lp = 0;
      const tap1 = Math.floor(sr * (ch === 0 ? 0.028 : 0.035));
      const tap2 = Math.floor(sr * (ch === 0 ? 0.068 : 0.079));
      const tap3 = Math.floor(sr * (ch === 0 ? 0.122 : 0.134));
      for (let i = 0; i < irLen; i++) {
        const t = i / sr;
        const env = Math.exp(-t * 4.1);
        const raw = (Math.random() * 2 - 1) * env;
        lp = lp * 0.72 + raw * 0.28;
        ir[i] = lp * 0.38;
      }
      if (tap1 < irLen) ir[tap1] += 0.45;
      if (tap2 < irLen) ir[tap2] += 0.28;
      if (tap3 < irLen) ir[tap3] += 0.16;
    }
    this.reverbNode = this.ctx.createConvolver();
    this.reverbNode.buffer = irBuf;
    const reverbLp = this.ctx.createBiquadFilter();
    reverbLp.type = 'lowpass';
    reverbLp.frequency.value = 3200;
    const reverbOut = this.ctx.createGain();
    reverbOut.gain.value = 0.26;
    this.reverbSend = this.ctx.createGain();
    this.reverbSend.gain.value = 1.0;
    this.reverbSend.connect(this.reverbNode);
    this.reverbNode.connect(reverbLp);
    reverbLp.connect(reverbOut);
    reverbOut.connect(this.sfxBusGain ?? this.masterGain);

    // Reusable 1.8s white/pinkish noise buffer for punchy impacts, afterburner & air bursts
    const noiseLen = Math.floor(sr * 1.8);
    this.sharedNoiseBuf = this.ctx.createBuffer(1, noiseLen, sr);
    const nData = this.sharedNoiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      nData[i] = Math.random() * 2 - 1;
    }

    // Subtle ambient stadium crowd murmur loop
    const length = sr * 4;
    const buffer = this.ctx.createBuffer(2, length, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.036;
        b6 = white * 0.115926;
      }
    }

    const crowdSrc = this.ctx.createBufferSource();
    crowdSrc.buffer = buffer;
    crowdSrc.loop = true;

    this.crowdFilter = this.ctx.createBiquadFilter();
    this.crowdFilter.type = 'bandpass';
    this.crowdFilter.frequency.value = 620;
    this.crowdFilter.Q.value = 0.55;

    this.crowdGain = this.ctx.createGain();
    this.crowdGain.gain.value = 0;

    crowdSrc.connect(this.crowdFilter);
    this.crowdFilter.connect(this.crowdGain);
    this.crowdGain.connect(this.crowdBusGain ?? this.masterGain);
    crowdSrc.start();

    // Smooth continuous ball-on-grass rolling rumble loop
    const rollSrc = this.ctx.createBufferSource();
    rollSrc.buffer = this.sharedNoiseBuf;
    rollSrc.loop = true;

    const rollLp = this.ctx.createBiquadFilter();
    rollLp.type = 'lowpass';
    rollLp.frequency.value = 260;

    this.rollFilter = this.ctx.createBiquadFilter();
    this.rollFilter.type = 'bandpass';
    this.rollFilter.frequency.value = 145;
    this.rollFilter.Q.value = 0.85;

    this.rollGain = this.ctx.createGain();
    this.rollGain.gain.value = 0;

    rollSrc.connect(this.rollFilter);
    this.rollFilter.connect(rollLp);
    rollLp.connect(this.rollGain);
    this.rollGain.connect(this.sfxBusGain ?? this.masterGain);
    rollSrc.start();

    // Warm Deep Rocket Combustion Rumble (lowpass-smoothed so boost never produces static air hiss)
    this.boostNoiseSrc = this.ctx.createBufferSource();
    this.boostNoiseSrc.buffer = this.sharedNoiseBuf;
    this.boostNoiseSrc.loop = true;

    this.boostNoiseFilter = this.ctx.createBiquadFilter();
    this.boostNoiseFilter.type = 'lowpass';
    this.boostNoiseFilter.frequency.value = 240;
    this.boostNoiseFilter.Q.value = 0.55;

    const boostLowLp = this.ctx.createBiquadFilter();
    boostLowLp.type = 'lowpass';
    boostLowLp.frequency.value = 520;

    this.boostNoiseGain = this.ctx.createGain();
    this.boostNoiseGain.gain.value = 0;

    this.boostNoiseSrc.connect(this.boostNoiseFilter);
    this.boostNoiseFilter.connect(boostLowLp);
    boostLowLp.connect(this.boostNoiseGain);
    this.boostNoiseGain.connect(this.sfxBusGain ?? this.masterGain);
    this.boostNoiseSrc.start();

    void this.loadAllSamples();
    void this.prepareVehicleSfxBuffers();
    void this.prepareMusicBuffers();
  }

  private async prepareVehicleSfxBuffers() {
    const OfflineCtx =
      window.OfflineAudioContext ||
      (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
    if (!OfflineCtx) return;

    const sr = Math.min(44100, this.ctx?.sampleRate || 44100);
    const makePinkNoise = (ctx: OfflineAudioContext, durSec: number): AudioBuffer => {
      const len = Math.max(1, Math.round(sr * durSec));
      const buf = ctx.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const out = buf.getChannelData(ch);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + w * 0.0555179;
          b1 = 0.99332 * b1 + w * 0.0750759;
          b2 = 0.96900 * b2 + w * 0.1538520;
          b3 = 0.86650 * b3 + w * 0.3104856;
          b4 = 0.55000 * b4 + w * 0.5329522;
          b5 = -0.7616 * b5 - w * 0.0168980;
          out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.095;
          b6 = w * 0.115926;
        }
      }
      return buf;
    };

    const polishBuffer = (buf: AudioBuffer, targetPeak: number) => {
      let peak = 0;
      for (let ch = 0; ch < buf.numberOfChannels; ch++) {
        const d = buf.getChannelData(ch);
        for (let i = 0; i < d.length; i++) {
          const a = Math.abs(d[i]);
          if (a > peak) peak = a;
        }
      }
      const scale = peak > 0.001 ? targetPeak / peak : 1;
      const fadeIn = Math.min(buf.length >> 2, Math.round(buf.sampleRate * 0.004));
      const fadeOut = Math.min(buf.length >> 1, Math.round(buf.sampleRate * 0.014));
      for (let ch = 0; ch < buf.numberOfChannels; ch++) {
        const d = buf.getChannelData(ch);
        for (let i = 0; i < d.length; i++) d[i] *= scale;
        for (let i = 0; i < fadeIn; i++) d[i] *= i / fadeIn;
        for (let i = 0; i < fadeOut; i++) d[d.length - 1 - i] *= i / fadeOut;
      }
      return buf;
    };

    try {
      // 1. Supersonic Mach Barrier Crack + Clean Concussive Sub-Whoomp (0.30s — ZERO rising wind hiss!)
      const sonicOff = new OfflineCtx(2, Math.round(sr * 0.30), sr);
      const sonicPink = makePinkNoise(sonicOff, 0.30);

      const sSub = sonicOff.createOscillator();
      const sSubG = sonicOff.createGain();
      sSub.type = 'sine';
      sSub.frequency.setValueAtTime(142, 0);
      sSub.frequency.exponentialRampToValueAtTime(42, 0.065);
      sSub.frequency.exponentialRampToValueAtTime(28, 0.24);
      sSubG.gain.setValueAtTime(0.002, 0);
      sSubG.gain.linearRampToValueAtTime(0.84, 0.005);
      sSubG.gain.exponentialRampToValueAtTime(0.001, 0.24);
      sSub.connect(sSubG);
      sSubG.connect(sonicOff.destination);
      sSub.start(0);
      sSub.stop(0.25);

      const sCrack = sonicOff.createOscillator();
      const sCrackLp = sonicOff.createBiquadFilter();
      const sCrackG = sonicOff.createGain();
      sCrack.type = 'triangle';
      sCrack.frequency.setValueAtTime(280, 0);
      sCrack.frequency.exponentialRampToValueAtTime(68, 0.045);
      sCrackLp.type = 'lowpass';
      sCrackLp.frequency.value = 680;
      sCrackG.gain.setValueAtTime(0.002, 0);
      sCrackG.gain.linearRampToValueAtTime(0.45, 0.004);
      sCrackG.gain.exponentialRampToValueAtTime(0.001, 0.075);
      sCrack.connect(sCrackLp);
      sCrackLp.connect(sCrackG);
      sCrackG.connect(sonicOff.destination);
      sCrack.start(0);
      sCrack.stop(0.08);

      const sAir = sonicOff.createBufferSource();
      sAir.buffer = sonicPink;
      const sAirLp = sonicOff.createBiquadFilter();
      sAirLp.type = 'lowpass';
      sAirLp.Q.value = 0.7;
      sAirLp.frequency.setValueAtTime(1050, 0);
      sAirLp.frequency.exponentialRampToValueAtTime(175, 0.22);
      const sAirG = sonicOff.createGain();
      sAirG.gain.setValueAtTime(0.002, 0);
      sAirG.gain.linearRampToValueAtTime(0.42, 0.006);
      sAirG.gain.exponentialRampToValueAtTime(0.001, 0.27);
      sAir.connect(sAirLp);
      sAirLp.connect(sAirG);
      sAirG.connect(sonicOff.destination);
      sAir.start(0);

      this.supersonicBoomBuffer = polishBuffer(await sonicOff.startRendering(), 0.78);

      // 2. Car Jump: Crisp Hydraulic Pneumatic Spring Pop + Tight Chassis Lift (0.14s, zero clipping)
      const jumpOff = new OfflineCtx(2, Math.round(sr * 0.14), sr);
      const jumpPink = makePinkNoise(jumpOff, 0.14);

      const jSpring = jumpOff.createOscillator();
      const jSpringLp = jumpOff.createBiquadFilter();
      const jSpringG = jumpOff.createGain();
      jSpring.type = 'triangle';
      jSpring.frequency.setValueAtTime(98, 0);
      jSpring.frequency.exponentialRampToValueAtTime(192, 0.018);
      jSpring.frequency.exponentialRampToValueAtTime(66, 0.075);
      jSpringLp.type = 'lowpass';
      jSpringLp.frequency.value = 640;
      jSpringG.gain.setValueAtTime(0.002, 0);
      jSpringG.gain.linearRampToValueAtTime(0.56, 0.005);
      jSpringG.gain.exponentialRampToValueAtTime(0.001, 0.088);
      jSpring.connect(jSpringLp);
      jSpringLp.connect(jSpringG);
      jSpringG.connect(jumpOff.destination);
      jSpring.start(0);
      jSpring.stop(0.092);

      const jThump = jumpOff.createOscillator();
      const jThumpG = jumpOff.createGain();
      jThump.type = 'sine';
      jThump.frequency.setValueAtTime(84, 0);
      jThump.frequency.exponentialRampToValueAtTime(34, 0.062);
      jThumpG.gain.setValueAtTime(0.002, 0);
      jThumpG.gain.linearRampToValueAtTime(0.62, 0.004);
      jThumpG.gain.exponentialRampToValueAtTime(0.001, 0.074);
      jThump.connect(jThumpG);
      jThumpG.connect(jumpOff.destination);
      jThump.start(0);
      jThump.stop(0.078);

      const jAir = jumpOff.createBufferSource();
      jAir.buffer = jumpPink;
      const jBp = jumpOff.createBiquadFilter();
      jBp.type = 'bandpass';
      jBp.Q.value = 0.85;
      jBp.frequency.setValueAtTime(560, 0);
      jBp.frequency.exponentialRampToValueAtTime(210, 0.11);
      const jLp = jumpOff.createBiquadFilter();
      jLp.type = 'lowpass';
      jLp.frequency.value = 920;
      const jAirG = jumpOff.createGain();
      jAirG.gain.setValueAtTime(0.002, 0);
      jAirG.gain.linearRampToValueAtTime(0.28, 0.008);
      jAirG.gain.exponentialRampToValueAtTime(0.001, 0.12);
      jAir.connect(jBp);
      jBp.connect(jLp);
      jLp.connect(jAirG);
      jAirG.connect(jumpOff.destination);
      jAir.start(0);

      this.jumpSfxBuffer = polishBuffer(await jumpOff.startRendering(), 0.72);

      // 3. Car Flip / Dodge: Punchy Directional Impulse + Silky Pink-Filtered Aerodynamic Slice (0.26s)
      const flipOff = new OfflineCtx(2, Math.round(sr * 0.26), sr);
      const flipPink = makePinkNoise(flipOff, 0.26);

      const fKick = flipOff.createOscillator();
      const fKickG = flipOff.createGain();
      fKick.type = 'sine';
      fKick.frequency.setValueAtTime(128, 0);
      fKick.frequency.exponentialRampToValueAtTime(34, 0.088);
      fKickG.gain.setValueAtTime(0.002, 0);
      fKickG.gain.linearRampToValueAtTime(0.72, 0.005);
      fKickG.gain.exponentialRampToValueAtTime(0.001, 0.098);
      fKick.connect(fKickG);
      fKickG.connect(flipOff.destination);
      fKick.start(0);
      fKick.stop(0.105);

      const fLatch = flipOff.createOscillator();
      const fLatchLp = flipOff.createBiquadFilter();
      const fLatchG = flipOff.createGain();
      fLatch.type = 'triangle';
      fLatch.frequency.setValueAtTime(235, 0);
      fLatch.frequency.exponentialRampToValueAtTime(86, 0.042);
      fLatchLp.type = 'lowpass';
      fLatchLp.frequency.value = 620;
      fLatchG.gain.setValueAtTime(0.002, 0);
      fLatchG.gain.linearRampToValueAtTime(0.32, 0.005);
      fLatchG.gain.exponentialRampToValueAtTime(0.001, 0.056);
      fLatch.connect(fLatchLp);
      fLatchLp.connect(fLatchG);
      fLatchG.connect(flipOff.destination);
      fLatch.start(0);
      fLatch.stop(0.06);

      const fAirBody = flipOff.createBufferSource();
      fAirBody.buffer = flipPink;
      const fLp = flipOff.createBiquadFilter();
      fLp.type = 'lowpass';
      fLp.Q.value = 0.85;
      fLp.frequency.setValueAtTime(1180, 0);
      fLp.frequency.exponentialRampToValueAtTime(220, 0.22);
      const fAirG = flipOff.createGain();
      fAirG.gain.setValueAtTime(0.002, 0);
      fAirG.gain.linearRampToValueAtTime(0.50, 0.014);
      fAirG.gain.exponentialRampToValueAtTime(0.001, 0.245);
      fAirBody.connect(fLp);
      fLp.connect(fAirG);
      fAirG.connect(flipOff.destination);
      fAirBody.start(0);

      const fSwish = flipOff.createBufferSource();
      fSwish.buffer = flipPink;
      const fBp = flipOff.createBiquadFilter();
      fBp.type = 'bandpass';
      fBp.Q.value = 1.25;
      fBp.frequency.setValueAtTime(690, 0);
      fBp.frequency.exponentialRampToValueAtTime(280, 0.20);
      const fSwishG = flipOff.createGain();
      fSwishG.gain.setValueAtTime(0.002, 0);
      fSwishG.gain.linearRampToValueAtTime(0.34, 0.018);
      fSwishG.gain.exponentialRampToValueAtTime(0.001, 0.22);
      fSwish.connect(fBp);
      fBp.connect(fSwishG);
      fSwishG.connect(flipOff.destination);
      fSwish.start(0, 0.01);

      this.flipSfxBuffer = polishBuffer(await flipOff.startRendering(), 0.76);
    } catch (err) {
      console.warn('Offline vehicle SFX render failed:', err);
    }
  }

  private async prepareMusicBuffers() {
    if (this.musicMode === 'menu') {
      await this.ensureMusicBuffer('menu');
      await this.ensureMusicBuffer('match');
    } else {
      await this.ensureMusicBuffer('match');
      await this.ensureMusicBuffer('menu');
    }
  }

  private async ensureMusicBuffer(mode: 'menu' | 'match'): Promise<AudioBuffer | null> {
    if (mode === 'menu') {
      if (this.musicMenuBuffer) return this.musicMenuBuffer;
      if (this.musicMenuRendering) return null;
      this.musicMenuRendering = true;
    } else {
      if (this.musicMatchBuffer) return this.musicMatchBuffer;
      if (this.musicMatchRendering) return null;
      this.musicMatchRendering = true;
    }

    try {
      const buf = await this.renderOfflineMusicTrack(mode);
      if (mode === 'menu') {
        this.musicMenuBuffer = buf;
      } else {
        this.musicMatchBuffer = buf;
      }
      if (this.musicMode === mode && this.enabled && this.musicEnabled) {
        this.startOrSwapMusicSource();
      }
      return buf;
    } catch (err) {
      console.warn('Offline music render failed:', err);
      return null;
    } finally {
      if (mode === 'menu') this.musicMenuRendering = false;
      else this.musicMatchRendering = false;
    }
  }

  /**
   * Renders an entire multi-bar stereo soundtrack into a single native AudioBuffer using OfflineAudioContext.
   * Once started, playback lives 100% on the native C++ audio hardware thread and is completely immune
   * to JS main-thread FPS drops, 3D graphics lag, or frame stalls.
   */
  private async renderOfflineMusicTrack(mode: 'menu' | 'match'): Promise<AudioBuffer | null> {
    const OfflineCtx =
      window.OfflineAudioContext ||
      (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
    if (!OfflineCtx) return null;

    const isMenu = mode === 'menu';
    const sr = Math.min(44100, this.ctx?.sampleRate || 44100);
    const bpm = isMenu ? 116 : 130;
    const stepDur = 60 / bpm / 4; // 16th note
    const bars = isMenu ? 8 : 16;
    const totalSteps = bars * 16;
    const loopDur = totalSteps * stepDur;
    const frameCount = Math.max(1, Math.round(loopDur * sr));

    const off = new OfflineCtx(2, frameCount, sr);

    // Shared offline noise buffer for crisp percussion, risers & crashes
    const noiseBuf = off.createBuffer(1, Math.floor(sr * 2.0), sr);
    const nArr = noiseBuf.getChannelData(0);
    for (let i = 0; i < nArr.length; i++) {
      nArr[i] = Math.random() * 2 - 1;
    }

    // Mastering chain inside offline render
    const masterComp = off.createDynamicsCompressor();
    masterComp.threshold.value = -10;
    masterComp.knee.value = 8;
    masterComp.ratio.value = 3.2;
    masterComp.attack.value = 0.005;
    masterComp.release.value = 0.14;

    const masterGain = off.createGain();
    masterGain.gain.value = isMenu ? 0.78 : 0.85;
    masterComp.connect(masterGain);
    masterGain.connect(off.destination);

    // Stereo stadium delay bus for melody & arps
    const delayL = off.createDelay(1.0);
    const delayR = off.createDelay(1.0);
    delayL.delayTime.value = stepDur * 3; // dotted 8th
    delayR.delayTime.value = stepDur * 2; // 8th
    const delayFbL = off.createGain();
    const delayFbR = off.createGain();
    delayFbL.gain.value = 0.28;
    delayFbR.gain.value = 0.24;
    const delayLp = off.createBiquadFilter();
    delayLp.type = 'lowpass';
    delayLp.frequency.value = 3400;
    const delayMerger = off.createChannelMerger(2);
    const delaySend = off.createGain();
    delaySend.gain.value = isMenu ? 0.26 : 0.24;

    delaySend.connect(delayL);
    delaySend.connect(delayR);
    delayL.connect(delayFbL);
    delayFbL.connect(delayL);
    delayR.connect(delayFbR);
    delayFbR.connect(delayR);
    delayL.connect(delayMerger, 0, 0);
    delayR.connect(delayMerger, 0, 1);
    delayMerger.connect(delayLp);
    delayLp.connect(masterComp);

    // Sidechain ducking bus synced to every kick drum for authentic stadium EDM pump!
    const sidechainBus = off.createGain();
    sidechainBus.gain.value = 1.0;
    sidechainBus.connect(masterComp);

    const scheduleSidechainDuck = (t: number, depth = 0.24) => {
      sidechainBus.gain.setValueAtTime(1.0, t);
      sidechainBus.gain.linearRampToValueAtTime(depth, t + 0.012);
      sidechainBus.gain.exponentialRampToValueAtTime(1.0, t + stepDur * 2.8);
    };

    const makePan = (panVal: number): StereoPannerNode | GainNode => {
      if (typeof off.createStereoPanner === 'function') {
        const p = off.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, panVal));
        return p;
      }
      return off.createGain();
    };

    if (isMenu) {
      // === MENU SONG: Warm Chill-House Stadium Lounge (116 BPM, 8 bars) ===
      for (let step = 0; step < totalSteps; step++) {
        const bar = Math.floor(step / 16) % 4;
        const section = Math.floor(step / 64); // 0..1
        const beatStep = step % 16;
        const t = step * stepDur;
        const chord = MENU_CHORDS[bar];
        const bassRoot = MENU_BASS_ROOTS[bar];

        // Kick
        if (beatStep === 0 || beatStep === 6 || beatStep === 8) {
          const kOsc = off.createOscillator();
          const kGain = off.createGain();
          kOsc.type = 'sine';
          kOsc.frequency.setValueAtTime(102, t);
          kOsc.frequency.exponentialRampToValueAtTime(42, t + 0.09);
          kGain.gain.setValueAtTime(0.002, t);
          kGain.gain.linearRampToValueAtTime(0.55, t + 0.008);
          kGain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
          kOsc.connect(kGain);
          kGain.connect(masterComp);
          kOsc.start(t);
          kOsc.stop(t + 0.25);
          if (beatStep === 0 || beatStep === 8) scheduleSidechainDuck(t, 0.42);
        }

        // Rimshot / brushed clap
        if (beatStep === 4 || beatStep === 12) {
          const rOsc = off.createOscillator();
          const rG = off.createGain();
          rOsc.type = 'triangle';
          rOsc.frequency.setValueAtTime(420, t);
          rOsc.frequency.exponentialRampToValueAtTime(185, t + 0.05);
          rG.gain.setValueAtTime(0.002, t);
          rG.gain.linearRampToValueAtTime(0.11, t + 0.004);
          rG.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
          rOsc.connect(rG);
          rG.connect(masterComp);
          rG.connect(delaySend);
          rOsc.start(t);
          rOsc.stop(t + 0.08);
        }

        // Shaker / hats
        if (beatStep % 2 === 1) {
          const isOff = beatStep % 4 === 2;
          const hSrc = off.createBufferSource();
          hSrc.buffer = noiseBuf;
          const hBp = off.createBiquadFilter();
          hBp.type = 'bandpass';
          hBp.frequency.value = isOff ? 6800 : 8400;
          hBp.Q.value = 1.2;
          const hG = off.createGain();
          hG.gain.setValueAtTime(isOff ? 0.045 : 0.022, t);
          hG.gain.exponentialRampToValueAtTime(0.0008, t + (isOff ? 0.065 : 0.028));
          const pan = makePan(beatStep % 4 === 1 ? -0.22 : 0.22);
          hSrc.connect(hBp);
          hBp.connect(hG);
          hG.connect(pan);
          pan.connect(masterComp);
          hSrc.start(t, (step * 0.09) % 1.2, 0.08);
        }

        // Warm Rhodes pad chords
        if (beatStep === 0 || beatStep === 10) {
          const dur = beatStep === 0 ? stepDur * 10 : stepDur * 6;
          const pBus = off.createGain();
          const pLp = off.createBiquadFilter();
          pLp.type = 'lowpass';
          pLp.frequency.setValueAtTime(1600, t);
          pLp.frequency.exponentialRampToValueAtTime(750, t + dur * 0.85);
          pBus.gain.setValueAtTime(0.003, t);
          pBus.gain.linearRampToValueAtTime(0.14, t + 0.028);
          pBus.gain.exponentialRampToValueAtTime(0.015, t + dur * 0.94);

          for (let i = 0; i < chord.length; i++) {
            const osc = off.createOscillator();
            osc.type = i === 1 ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(midiToHz(chord[i]), t);
            osc.detune.setValueAtTime((i - 2) * 3.2, t);
            osc.connect(pLp);
            osc.start(t);
            osc.stop(Math.min(loopDur, t + dur));
          }
          pLp.connect(pBus);
          pBus.connect(sidechainBus);
          pBus.connect(delaySend);
        }

        // Smooth sub bass
        if (beatStep === 0 || beatStep === 6 || beatStep === 10) {
          const bOsc = off.createOscillator();
          const bG = off.createGain();
          bOsc.type = 'sine';
          bOsc.frequency.setValueAtTime(midiToHz(bassRoot), t);
          bG.gain.setValueAtTime(0.003, t);
          bG.gain.linearRampToValueAtTime(0.32, t + 0.018);
          bG.gain.exponentialRampToValueAtTime(0.002, t + stepDur * 3.1);
          bOsc.connect(bG);
          bG.connect(sidechainBus);
          bOsc.start(t);
          bOsc.stop(Math.min(loopDur, t + stepDur * 3.2));
        }

        // Arpeggio
        if (beatStep === 2 || beatStep === 5 || beatStep === 10 || beatStep === 14) {
          const note = MENU_ARP_PATTERNS[bar][Math.floor(beatStep / 2) % 8];
          const aOsc = off.createOscillator();
          const aLp = off.createBiquadFilter();
          const aG = off.createGain();
          aOsc.type = 'triangle';
          aOsc.frequency.setValueAtTime(midiToHz(note), t);
          aLp.type = 'lowpass';
          aLp.frequency.setValueAtTime(2200, t);
          aG.gain.setValueAtTime(0.002, t);
          aG.gain.linearRampToValueAtTime(0.075, t + 0.012);
          aG.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 2.1);
          const pan = makePan(Math.sin(step * 0.7) * 0.38);
          aOsc.connect(aLp);
          aLp.connect(aG);
          aG.connect(pan);
          pan.connect(sidechainBus);
          aG.connect(delaySend);
          aOsc.start(t);
          aOsc.stop(Math.min(loopDur, t + stepDur * 2.2));
        }

        // Lead melody in bars 4..7
        const leadNote = MENU_LEAD_MELODY[step % 64];
        if (section === 1 && leadNote > 0) {
          const lOsc = off.createOscillator();
          const lLp = off.createBiquadFilter();
          const lG = off.createGain();
          lOsc.type = 'sine';
          lOsc.frequency.setValueAtTime(midiToHz(leadNote), t);
          lLp.type = 'lowpass';
          lLp.frequency.setValueAtTime(2600, t);
          lG.gain.setValueAtTime(0.002, t);
          lG.gain.linearRampToValueAtTime(0.11, t + 0.02);
          lG.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 3.5);
          lOsc.connect(lLp);
          lLp.connect(lG);
          lG.connect(sidechainBus);
          lG.connect(delaySend);
          lOsc.start(t);
          lOsc.stop(Math.min(loopDur, t + stepDur * 3.6));
        }
      }
    } else {
      // === HIGH-ENERGY IN-GAME STADIUM ANTHEM (130 BPM, 16 bars: Build -> Explosive Drop) ===
      for (let step = 0; step < totalSteps; step++) {
        const barIdx = Math.floor(step / 16); // 0..15
        const chordIdx = barIdx % 4;
        const isDrop = barIdx >= 8; // Bars 0..7 energetic build, Bars 8..15 full stadium drop!
        const isBuildBar = barIdx === 7 || barIdx === 15;
        const beatStep = step % 16;
        const t = step * stepDur;
        const chord = MATCH_CHORDS[chordIdx];
        const bassRoot = MATCH_BASS_ROOTS[chordIdx];

        // 1. Punchy Stadium EDM Kick (4-on-the-floor + pre-drop snare roll on bar 7)
        const kickHit =
          beatStep % 4 === 0 && !(barIdx === 7 && beatStep >= 8);
        if (kickHit) {
          const kBody = off.createOscillator();
          const kSub = off.createOscillator();
          const kG = off.createGain();
          kBody.type = 'sine';
          kSub.type = 'sine';
          kBody.frequency.setValueAtTime(148, t);
          kBody.frequency.exponentialRampToValueAtTime(46, t + 0.065);
          kSub.frequency.setValueAtTime(74, t);
          kSub.frequency.exponentialRampToValueAtTime(38, t + 0.14);

          kG.gain.setValueAtTime(0.002, t);
          kG.gain.linearRampToValueAtTime(isDrop ? 0.68 : 0.56, t + 0.005);
          kG.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

          kBody.connect(kG);
          kSub.connect(kG);
          kG.connect(masterComp);
          kBody.start(t);
          kSub.start(t);
          kBody.stop(t + 0.25);
          kSub.stop(t + 0.25);
          scheduleSidechainDuck(t, isDrop ? 0.16 : 0.28);
        }

        // 2. Crisp Stadium Clap / Snare (beats 2 & 4 + hype build roll on bar 7 & 15)
        const isBuildRoll =
          (barIdx === 7 && (beatStep >= 8 || (beatStep >= 12))) ||
          (barIdx === 15 && beatStep >= 12);
        const snareHit =
          beatStep === 4 ||
          beatStep === 12 ||
          (barIdx === 7 && beatStep >= 8 && beatStep % 2 === 0) ||
          (barIdx === 7 && beatStep >= 12) ||
          (barIdx === 15 && beatStep >= 12);

        if (snareHit) {
          const rollScale = isBuildRoll ? 0.55 + (beatStep - 8) * 0.06 : 1.0;
          const sTone = off.createOscillator();
          const sToneG = off.createGain();
          sTone.type = 'triangle';
          sTone.frequency.setValueAtTime(isBuildRoll ? 220 + beatStep * 10 : 195, t);
          sTone.frequency.exponentialRampToValueAtTime(105, t + 0.06);
          sToneG.gain.setValueAtTime(0.16 * rollScale, t);
          sToneG.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
          sTone.connect(sToneG);
          sToneG.connect(masterComp);
          sTone.start(t);
          sTone.stop(t + 0.09);

          const sNoise = off.createBufferSource();
          sNoise.buffer = noiseBuf;
          const sBp = off.createBiquadFilter();
          sBp.type = 'bandpass';
          sBp.frequency.value = isDrop ? 2100 : 1750;
          sBp.Q.value = 0.9;
          const sNG = off.createGain();
          sNG.gain.setValueAtTime((isDrop ? 0.22 : 0.16) * rollScale, t);
          sNG.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
          sNoise.connect(sBp);
          sBp.connect(sNG);
          sNG.connect(masterComp);
          sNG.connect(delaySend);
          sNoise.start(t, (step * 0.13) % 1.2, 0.13);
        }

        // 3. Driving 16th-note Hi-hats & Offbeat Open Hats
        if (beatStep % 2 === 1 || (isDrop && beatStep % 4 === 2)) {
          const isOpen = beatStep % 4 === 2;
          const hSrc = off.createBufferSource();
          hSrc.buffer = noiseBuf;
          const hHp = off.createBiquadFilter();
          hHp.type = 'highpass';
          hHp.frequency.value = isOpen ? 6800 : 9200;
          const hG = off.createGain();
          hG.gain.setValueAtTime(
            isOpen ? (isDrop ? 0.075 : 0.05) : (isDrop ? 0.032 : 0.02),
            t
          );
          hG.gain.exponentialRampToValueAtTime(0.0008, t + (isOpen ? 0.085 : 0.03));
          const pan = makePan(isOpen ? 0.28 : -0.25);
          hSrc.connect(hHp);
          hHp.connect(hG);
          hG.connect(pan);
          pan.connect(masterComp);
          hSrc.start(t, (step * 0.07) % 1.3, 0.095);
        }

        // Crash Cymbal on Bar 0 & Drop Bar 8
        if ((barIdx === 0 || barIdx === 8) && beatStep === 0) {
          const crSrc = off.createBufferSource();
          crSrc.buffer = noiseBuf;
          const crHp = off.createBiquadFilter();
          crHp.type = 'highpass';
          crHp.frequency.value = 4600;
          const crG = off.createGain();
          crG.gain.setValueAtTime(0.22, t);
          crG.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
          crSrc.connect(crHp);
          crHp.connect(crG);
          crG.connect(masterComp);
          crSrc.start(t, 0, Math.min(1.2, loopDur - t));
        }

        // Riser sweep on Bar 7 into the Drop
        if (barIdx === 7 && beatStep === 0) {
          const risSrc = off.createBufferSource();
          risSrc.buffer = noiseBuf;
          const risBp = off.createBiquadFilter();
          risBp.type = 'bandpass';
          risBp.Q.value = 2.4;
          risBp.frequency.setValueAtTime(320, t);
          risBp.frequency.exponentialRampToValueAtTime(4200, t + stepDur * 15.8);
          const risG = off.createGain();
          risG.gain.setValueAtTime(0.005, t);
          risG.gain.linearRampToValueAtTime(0.18, t + stepDur * 15);
          risG.gain.linearRampToValueAtTime(0.001, t + stepDur * 16);
          risSrc.connect(risBp);
          risBp.connect(risG);
          risG.connect(masterComp);
          risSrc.start(t, 0.2, Math.min(stepDur * 16, loopDur - t));
        }

        // 4. Driving Rolling 16th/8th Stadium Bassline (Sub + Gritty Saw Mid-Layer)
        const bassPlay = isDrop
          ? beatStep % 2 === 0 || beatStep === 11 || beatStep === 15
          : beatStep === 2 || beatStep === 6 || beatStep === 10 || beatStep === 14;
        if (bassPlay && !(barIdx === 7 && beatStep >= 12)) {
          const oct = beatStep === 6 || beatStep === 14 ? 12 : 0;
          const freq = midiToHz(bassRoot + oct);
          const bSub = off.createOscillator();
          const bMid = off.createOscillator();
          const bLp = off.createBiquadFilter();
          const bG = off.createGain();

          bSub.type = 'sine';
          bSub.frequency.setValueAtTime(freq, t);
          bMid.type = 'sawtooth';
          bMid.frequency.setValueAtTime(freq * 2, t);

          bLp.type = 'lowpass';
          bLp.Q.value = 1.8;
          bLp.frequency.setValueAtTime(isDrop ? 920 : 560, t);
          bLp.frequency.exponentialRampToValueAtTime(160, t + stepDur * 1.8);

          bG.gain.setValueAtTime(0.003, t);
          bG.gain.linearRampToValueAtTime(isDrop ? 0.34 : 0.26, t + 0.01);
          bG.gain.exponentialRampToValueAtTime(0.002, t + stepDur * 1.9);

          const midG = off.createGain();
          midG.gain.value = isDrop ? 0.42 : 0.28;
          bSub.connect(bG);
          bMid.connect(midG);
          midG.connect(bLp);
          bLp.connect(bG);
          bG.connect(sidechainBus);
          bSub.start(t);
          bMid.start(t);
          const endT = Math.min(loopDur, t + stepDur * 2.0);
          bSub.stop(endT);
          bMid.stop(endT);
        }

        // 5. Massive Stereo Detuned Supersaw Chords (rhythm stabs in build, full sidechained anthem in Drop!)
        const chordHit = isDrop
          ? beatStep === 0 || beatStep === 6 || beatStep === 10
          : beatStep === 0 || beatStep === 6 || beatStep === 12;
        if (chordHit && !(isBuildBar && beatStep >= 12)) {
          const stabDur = isDrop
            ? beatStep === 0
              ? stepDur * 5.6
              : beatStep === 6
                ? stepDur * 3.8
                : stepDur * 5.6
            : stepDur * 3.4;

          const cBus = off.createGain();
          const cLp = off.createBiquadFilter();
          cLp.type = 'lowpass';
          cLp.Q.value = 1.1;
          cLp.frequency.setValueAtTime(isDrop ? 4600 : 2100, t);
          cLp.frequency.exponentialRampToValueAtTime(isDrop ? 1650 : 720, t + stabDur * 0.9);

          cBus.gain.setValueAtTime(0.003, t);
          cBus.gain.linearRampToValueAtTime(isDrop ? 0.14 : 0.095, t + 0.014);
          cBus.gain.exponentialRampToValueAtTime(0.004, t + stabDur * 0.95);

          for (let i = 0; i < chord.length; i++) {
            const f = midiToHz(chord[i]);
            const o1 = off.createOscillator();
            const o2 = off.createOscillator();
            o1.type = isDrop ? 'sawtooth' : 'triangle';
            o2.type = 'sawtooth';
            o1.frequency.setValueAtTime(f, t);
            o2.frequency.setValueAtTime(f, t);
            o1.detune.setValueAtTime(-9 + i * 2, t);
            o2.detune.setValueAtTime(9 - i * 1.5, t);
            const p1 = makePan(i % 2 === 0 ? -0.45 : 0.45);
            const p2 = makePan(i % 2 === 0 ? 0.45 : -0.45);
            o1.connect(p1);
            o2.connect(p2);
            p1.connect(cLp);
            p2.connect(cLp);
            const stopT = Math.min(loopDur, t + stabDur);
            o1.start(t);
            o2.start(t);
            o1.stop(stopT);
            o2.stop(stopT);
          }
          cLp.connect(cBus);
          cBus.connect(sidechainBus);
          cBus.connect(delaySend);
        }

        // 6. Energetic 16th-note Stadium Synth Pluck Arpeggio
        if (beatStep % 2 === 0 && !(barIdx === 7 && beatStep >= 12)) {
          const arpNote = chord[(Math.floor(beatStep / 2) + barIdx) % chord.length] + 12;
          const aOsc = off.createOscillator();
          const aLp = off.createBiquadFilter();
          const aG = off.createGain();
          aOsc.type = 'sawtooth';
          aOsc.frequency.setValueAtTime(midiToHz(arpNote), t);
          aLp.type = 'lowpass';
          aLp.frequency.setValueAtTime(isDrop ? 3800 : 2400, t);
          aLp.frequency.exponentialRampToValueAtTime(850, t + stepDur * 1.6);
          aG.gain.setValueAtTime(0.002, t);
          aG.gain.linearRampToValueAtTime(isDrop ? 0.068 : 0.052, t + 0.008);
          aG.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 1.7);
          const pan = makePan(Math.sin(step * 0.6) * 0.42);
          aOsc.connect(aLp);
          aLp.connect(aG);
          aG.connect(pan);
          pan.connect(sidechainBus);
          aG.connect(delaySend);
          aOsc.start(t);
          aOsc.stop(Math.min(loopDur, t + stepDur * 1.8));
        }

        // 7. Soaring Festival Stadium Lead Melody during Drop (Bars 8..15)
        const leadNote = MATCH_DROP_LEAD[step % 64];
        if (isDrop && leadNote > 0) {
          const freq = midiToHz(leadNote);
          const l1 = off.createOscillator();
          const l2 = off.createOscillator();
          const lLp = off.createBiquadFilter();
          const lG = off.createGain();
          l1.type = 'sawtooth';
          l2.type = 'triangle';
          l1.frequency.setValueAtTime(freq, t);
          l2.frequency.setValueAtTime(freq * 1.004, t);
          lLp.type = 'lowpass';
          lLp.frequency.setValueAtTime(4200, t);
          lLp.frequency.exponentialRampToValueAtTime(1600, t + stepDur * 2.2);
          lG.gain.setValueAtTime(0.002, t);
          lG.gain.linearRampToValueAtTime(0.115, t + 0.012);
          lG.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 2.3);
          l1.connect(lLp);
          l2.connect(lLp);
          lLp.connect(lG);
          lG.connect(sidechainBus);
          lG.connect(delaySend);
          const stopT = Math.min(loopDur, t + stepDur * 2.4);
          l1.start(t);
          l2.start(t);
          l1.stop(stopT);
          l2.stop(stopT);
        }
      }
    }

    const rendered = await off.startRendering();

    // Gentle peak normalization to -1.5 dBFS + micro seam crossfade so loop wrap never clicks
    let peak = 0;
    for (let ch = 0; ch < rendered.numberOfChannels; ch++) {
      const data = rendered.getChannelData(ch);
      for (let i = 0; i < data.length; i++) {
        const a = Math.abs(data[i]);
        if (a > peak) peak = a;
      }
    }
    const fadeInSamples = Math.min(rendered.length >> 2, Math.round(rendered.sampleRate * 0.006));
    const fadeOutSamples = Math.min(rendered.length >> 2, Math.round(rendered.sampleRate * 0.01));
    const scale = peak > 0.01 ? 0.84 / peak : 1.0;
    for (let ch = 0; ch < rendered.numberOfChannels; ch++) {
      const data = rendered.getChannelData(ch);
      for (let i = 0; i < data.length; i++) {
        data[i] *= scale;
      }
      for (let i = 0; i < fadeInSamples; i++) {
        data[i] *= i / fadeInSamples;
      }
      for (let i = 0; i < fadeOutSamples; i++) {
        data[data.length - 1 - i] *= i / fadeOutSamples;
      }
    }
    return rendered;
  }

  private stopActiveMusicSource() {
    if (this.activeMusicSrc) {
      try {
        this.activeMusicSrc.onended = null;
        this.activeMusicSrc.stop();
        this.activeMusicSrc.disconnect();
      } catch {
        // ignore
      }
      this.activeMusicSrc = null;
      this.activeMusicSrcMode = 'off';
    }
  }

  private startOrSwapMusicSource() {
    if (!this.ctx || !this.musicBusFilter) return;
    const mode = this.musicMode;
    if (!this.enabled || !this.musicEnabled || mode === 'off') {
      this.stopActiveMusicSource();
      return;
    }
    if (this.ctx.state !== 'running') {
      return;
    }
    if (this.activeMusicSrc && this.activeMusicSrcMode === mode) {
      return;
    }
    const buf = mode === 'menu' ? this.musicMenuBuffer : this.musicMatchBuffer;
    if (!buf) {
      void this.ensureMusicBuffer(mode);
      return;
    }
    this.stopActiveMusicSource();
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(this.musicBusFilter);
    src.start(this.ctx.currentTime + 0.015);
    this.activeMusicSrc = src;
    this.activeMusicSrcMode = mode;
  }

  private async loadAllSamples() {
    if (!this.ctx || !this.masterGain || this.samplesLoaded || this.samplesLoading) return;
    this.samplesLoading = true;

    const loadBuffer = async (url: string): Promise<AudioBuffer | null> => {
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        if (!this.ctx) return null;
        return await this.ctx.decodeAudioData(arr);
      } catch (err) {
        console.warn('Audio load failed:', url, err);
        return null;
      }
    };

    const configureLoop = (src: AudioBufferSourceNode, buf: AudioBuffer, trim = 0.0) => {
      src.buffer = buf;
      src.loop = true;
      if (trim > 0 && buf.duration > trim * 3) {
        src.loopStart = trim;
        src.loopEnd = buf.duration - trim;
      }
    };

    const [
      lowBuf,
      midBuf,
      highBuf,
      boostBuf,
      brakeBuf,
      cheerBuf,
      waveBuf,
      roarBuf,
      yellBuf,
      kickBuf,
      hitHardBuf,
      bounceBuf,
      goalExpBuf,
      demoExpBuf,
      pickupBuf,
      whistleBuf,
      hornBuf,
      cnt3Buf,
      cnt2Buf,
      cnt1Buf,
    ] = await Promise.all([
      loadBuffer('/audio/engine-low.wav'),
      loadBuffer('/audio/engine-mid.wav'),
      loadBuffer('/audio/engine-high.wav'),
      loadBuffer('/audio/boost.mp3'),
      loadBuffer('/audio/tire-brake.mp3'),
      loadBuffer('/audio/goal-cheer.mp3'),
      loadBuffer('/audio/crowd-wave.mp3'),
      loadBuffer('/audio/crowd-roar.mp3'),
      loadBuffer('/audio/crowd-yell.mp3'),
      loadBuffer('/audio/ball-kick.mp3'),
      loadBuffer('/audio/ball-hit-hard.mp3'),
      loadBuffer('/audio/ball-bounce.mp3'),
      loadBuffer('/audio/goal-explosion.mp3'),
      loadBuffer('/audio/demo-explosion.mp3'),
      loadBuffer('/audio/boost-pickup.mp3'),
      loadBuffer('/audio/whistle.mp3'),
      loadBuffer('/audio/horn.mp3'),
      loadBuffer('/audio/crowd-count-3.mp3'),
      loadBuffer('/audio/crowd-count-2.mp3'),
      loadBuffer('/audio/crowd-count-1.mp3'),
    ]);

    if (!this.ctx || !this.masterGain) return;

    const normalizePeak = (buf: AudioBuffer | null, targetPeak = 0.92): AudioBuffer | null => {
      if (!buf) return null;
      let peak = 0;
      for (let ch = 0; ch < buf.numberOfChannels; ch++) {
        const chData = buf.getChannelData(ch);
        for (let i = 0; i < chData.length; i++) {
          const a = Math.abs(chData[i]);
          if (a > peak) peak = a;
        }
      }
      if (peak > 0.001 && peak < targetPeak * 0.85) {
        const scale = Math.min(8.0, targetPeak / peak);
        for (let ch = 0; ch < buf.numberOfChannels; ch++) {
          const chData = buf.getChannelData(ch);
          for (let i = 0; i < chData.length; i++) {
            chData[i] = Math.max(-1, Math.min(1, chData[i] * scale));
          }
        }
      }
      return buf;
    };

    this.goalCheerBuffer = normalizePeak(cheerBuf, 0.88);
    this.crowdWaveBuffer = normalizePeak(waveBuf, 0.88);
    this.crowdRoarBuffer = normalizePeak(roarBuf, 0.90);
    this.crowdYellBuffer = normalizePeak(yellBuf, 0.88);
    this.ballKickBuffer = normalizePeak(kickBuf, 0.95);
    this.ballHitHardBuffer = normalizePeak(hitHardBuf, 0.96);
    this.ballBounceBuffer = normalizePeak(bounceBuf, 0.90);
    this.goalExplosionBuffer = normalizePeak(goalExpBuf, 0.95);
    this.demoExplosionBuffer = normalizePeak(demoExpBuf, 0.95);
    this.boostPickupBuffer = normalizePeak(pickupBuf, 0.88);
    this.whistleBuffer = normalizePeak(whistleBuf, 0.92);
    this.hornBuffer = normalizePeak(hornBuf, 0.90);
    this.crowdCount3Buffer = normalizePeak(cnt3Buf, 0.96);
    this.crowdCount2Buffer = normalizePeak(cnt2Buf, 0.96);
    this.crowdCount1Buffer = normalizePeak(cnt1Buf, 0.96);

    if (lowBuf && midBuf && highBuf) {
      // Dynamic sports exhaust EQ: tight low-end growl + snarling mid-range + responsive RPM lowpass
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'highpass';
      this.engineFilter.frequency.value = 68;
      this.engineFilter.Q.value = 0.65;

      this.enginePresence = this.ctx.createBiquadFilter();
      this.enginePresence.type = 'peaking';
      this.enginePresence.frequency.value = 480;
      this.enginePresence.Q.value = 0.9;
      this.enginePresence.gain.value = 1.6;

      this.engineWarmLp = this.ctx.createBiquadFilter();
      this.engineWarmLp.type = 'lowpass';
      this.engineWarmLp.frequency.value = 950;
      this.engineWarmLp.Q.value = 0.65;

      this.engineFilter.connect(this.enginePresence);
      this.enginePresence.connect(this.engineWarmLp);
      this.engineWarmLp.connect(this.engineBusGain ?? this.masterGain);

      this.engineLowGain = this.ctx.createGain();
      this.engineLowGain.gain.value = 0;
      this.engineLowSrc = this.ctx.createBufferSource();
      configureLoop(this.engineLowSrc, lowBuf);
      this.engineLowSrc.playbackRate.value = 1.0;
      this.engineLowSrc.connect(this.engineLowGain);
      this.engineLowGain.connect(this.engineFilter);
      this.engineLowSrc.start(0);

      this.engineMidGain = this.ctx.createGain();
      this.engineMidGain.gain.value = 0;
      this.engineMidSrc = this.ctx.createBufferSource();
      configureLoop(this.engineMidSrc, midBuf);
      this.engineMidSrc.playbackRate.value = 0.98;
      this.engineMidSrc.connect(this.engineMidGain);
      this.engineMidGain.connect(this.engineFilter);
      this.engineMidSrc.start(0);

      this.engineHighGain = this.ctx.createGain();
      this.engineHighGain.gain.value = 0.0;
      this.engineHighSrc = this.ctx.createBufferSource();
      configureLoop(this.engineHighSrc, highBuf);
      this.engineHighSrc.playbackRate.value = 1.02;
      this.engineHighSrc.connect(this.engineHighGain);
      this.engineHighGain.connect(this.engineFilter);
      this.engineHighSrc.start(0);

      if (boostBuf) {
        const boostLp = this.ctx.createBiquadFilter();
        boostLp.type = 'lowpass';
        boostLp.frequency.value = 1550;
        boostLp.Q.value = 0.45;
        this.boostSampleGain = this.ctx.createGain();
        this.boostSampleGain.gain.value =
          this.boostActiveState && this.enabled && !this.loopsMuted ? 0.42 : 0;
        this.boostSampleSrc = this.ctx.createBufferSource();
        configureLoop(this.boostSampleSrc, boostBuf, 0.05);
        this.boostSampleSrc.playbackRate.value = 1.05;
        this.boostSampleSrc.connect(boostLp);
        boostLp.connect(this.boostSampleGain);
        this.boostSampleGain.connect(this.sfxBusGain ?? this.masterGain);
        this.boostSampleSrc.start(0, 0.05);
      }

      if (brakeBuf) {
        const brakeHp = this.ctx.createBiquadFilter();
        brakeHp.type = 'highpass';
        brakeHp.frequency.value = 340;
        const brakeLp = this.ctx.createBiquadFilter();
        brakeLp.type = 'lowpass';
        brakeLp.frequency.value = 2100;
        this.brakeSampleGain = this.ctx.createGain();
        this.brakeSampleGain.gain.value =
          this.brakingSkidState && this.enabled && !this.loopsMuted ? 0.22 : 0;
        this.brakeSampleSrc = this.ctx.createBufferSource();
        configureLoop(this.brakeSampleSrc, brakeBuf, 0.04);
        this.brakeSampleSrc.connect(brakeHp);
        brakeHp.connect(brakeLp);
        brakeLp.connect(this.brakeSampleGain);
        this.brakeSampleGain.connect(this.sfxBusGain ?? this.masterGain);
        this.brakeSampleSrc.start(0, 0.04);
      }

      this.samplesLoaded = true;
      this.applyCarSpeedMix(this.lastSpeedKmh);
    } else {
      this.fallbackOsc = this.ctx.createOscillator();
      this.fallbackOsc.type = 'sawtooth';
      this.fallbackOsc.frequency.value = 82;
      this.fallbackFilter = this.ctx.createBiquadFilter();
      this.fallbackFilter.type = 'lowpass';
      this.fallbackFilter.frequency.value = 320;
      this.fallbackGain = this.ctx.createGain();
      this.fallbackGain.gain.value = 0;
      this.fallbackOsc.connect(this.fallbackFilter);
      this.fallbackFilter.connect(this.fallbackGain);
      this.fallbackGain.connect(this.engineBusGain ?? this.masterGain);
      this.fallbackOsc.start();
    }
  }

  setEnabled(next: boolean) {
    this.enabled = next;
    if (next) {
      this.ensureContext();
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().then(() => {
          this.syncMusicGain();
        });
      }
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(next ? 0.90 : 0, now + 0.18);
    }
    if (next && this.samplesLoaded) {
      this.applyCarSpeedMix(this.lastSpeedKmh);
    }
    if (!next) {
      this.setBallRolling(0);
    }
    this.syncMusicGain();
  }

  unlockContext() {
    if (!this.enabled) return;
    this.ensureContext();
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().then(() => {
        this.syncMusicGain();
      });
    } else {
      this.syncMusicGain();
    }
  }

  getCaptureAudioStream(): MediaStream | null {
    this.ensureContext();
    if (!this.ctx || typeof this.ctx.createMediaStreamDestination !== 'function') {
      return null;
    }
    if (!this.recordDest) {
      try {
        this.recordDest = this.ctx.createMediaStreamDestination();
        if (this.compressor) {
          this.compressor.connect(this.recordDest);
        }
        if (this.musicMasterGain) {
          this.musicMasterGain.connect(this.recordDest);
        }
      } catch {
        this.recordDest = null;
        return null;
      }
    }
    return this.recordDest.stream;
  }

  setMusicEnabled(next: boolean) {
    this.musicEnabled = next;
    if (next && this.enabled) this.ensureContext();
    this.syncMusicGain();
  }

  setMusicMode(mode: MusicMode) {
    if (this.enabled && this.musicEnabled && mode !== 'off') {
      this.ensureContext();
    }
    if (this.musicMode === mode) {
      this.syncMusicGain();
      return;
    }
    this.musicMode = mode;
    if (this.ctx && this.musicBusFilter && this.musicDuckGain) {
      const now = this.ctx.currentTime;
      this.musicBusFilter.frequency.cancelScheduledValues(now);
      this.musicBusFilter.frequency.setTargetAtTime(16500, now, 0.08);
      this.musicBusFilter.Q.setTargetAtTime(0.4, now, 0.08);
      this.musicDuckGain.gain.cancelScheduledValues(now);
      this.musicDuckGain.gain.setTargetAtTime(1.0, now, 0.08);
    }
    this.syncMusicGain();
  }

  duckMusic(durationSec = 1.6, duckLevel = 0.28) {
    if (!this.ctx || !this.musicDuckGain) return;
    const now = this.ctx.currentTime;
    this.musicDuckGain.gain.cancelScheduledValues(now);
    this.musicDuckGain.gain.setValueAtTime(this.musicDuckGain.gain.value, now);
    this.musicDuckGain.gain.linearRampToValueAtTime(duckLevel, now + 0.05);
    this.musicDuckGain.gain.linearRampToValueAtTime(1.0, now + Math.max(0.4, durationSec));
  }

  setChannelVolumes(vols: { sfx?: number; engine?: number; crowd?: number; music?: number }) {
    if (typeof vols.sfx === 'number' && Number.isFinite(vols.sfx)) {
      this.sfxVolume = Math.max(0, Math.min(1, vols.sfx));
    }
    if (typeof vols.engine === 'number' && Number.isFinite(vols.engine)) {
      this.engineVolume = Math.max(0, Math.min(1, vols.engine));
    }
    if (typeof vols.crowd === 'number' && Number.isFinite(vols.crowd)) {
      this.crowdVolume = Math.max(0, Math.min(1, vols.crowd));
    }
    if (typeof vols.music === 'number' && Number.isFinite(vols.music)) {
      this.musicVolume = Math.max(0, Math.min(1, vols.music));
    }
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.sfxBusGain) {
        this.sfxBusGain.gain.setTargetAtTime(this.sfxVolume, now, 0.03);
      }
      if (this.engineBusGain) {
        this.engineBusGain.gain.setTargetAtTime(this.engineVolume, now, 0.03);
      }
      if (this.crowdBusGain) {
        this.crowdBusGain.gain.setTargetAtTime(this.crowdVolume, now, 0.03);
      }
    }
    this.syncMusicGain();
  }

  private syncMusicGain() {
    if (!this.ctx || !this.musicMasterGain) return;
    const now = this.ctx.currentTime;
    const active = this.enabled && this.musicEnabled && this.musicMode !== 'off';
    const target = !active ? 0 : (this.musicMode === 'menu' ? 0.30 : 0.32) * this.musicVolume;
    this.musicMasterGain.gain.cancelScheduledValues(now);
    this.musicMasterGain.gain.setValueAtTime(this.musicMasterGain.gain.value, now);
    this.musicMasterGain.gain.linearRampToValueAtTime(target, now + 0.28);
    if (active) {
      this.startOrSwapMusicSource();
    } else {
      this.stopActiveMusicSource();
    }
  }

  private registerTransientNode(node: AudioScheduledSourceNode) {
    this.activeTransientNodes.add(node);
    node.onended = () => {
      this.activeTransientNodes.delete(node);
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    };
  }

  private silenceVehicleLoopsNow() {
    this.boostActiveState = false;
    this.brakingSkidState = false;
    this.lastSpeedKmh = 0;
    this.lastAppliedSpeed = -1;
    this.lastAppliedActive = false;
    this.lastRollSpeed = 0;
    this.currentGear = 1;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const fadeGain = (g: GainNode | null) => {
      if (!g) return;
      g.gain.cancelScheduledValues(now);
      g.gain.setTargetAtTime(0, now, 0.012);
    };
    fadeGain(this.boostSampleGain);
    fadeGain(this.boostNoiseGain);
    fadeGain(this.brakeSampleGain);
    fadeGain(this.engineLowGain);
    fadeGain(this.engineMidGain);
    fadeGain(this.engineHighGain);
    fadeGain(this.fallbackGain);
    fadeGain(this.rollGain);
  }

  stopSceneAudio(muteLoops = true) {
    this.loopsMuted = muteLoops;

    for (const node of Array.from(this.activeTransientNodes)) {
      try {
        node.onended = null;
        node.stop();
        node.disconnect();
      } catch {
        // ignore already finished nodes
      }
    }
    this.activeTransientNodes.clear();

    if (this.activeCheerSrc) {
      try {
        this.activeCheerSrc.onended = null;
        this.activeCheerSrc.stop();
        this.activeCheerSrc.disconnect();
      } catch {
        // ignore
      }
      this.activeCheerSrc = null;
    }

    if (this.ctx && this.crowdGain && this.crowdFilter) {
      const now = this.ctx.currentTime;
      this.crowdGain.gain.cancelScheduledValues(now);
      this.crowdGain.gain.setTargetAtTime(muteLoops || !this.enabled ? 0 : 0.14, now, 0.03);
      this.crowdFilter.frequency.cancelScheduledValues(now);
      this.crowdFilter.frequency.setTargetAtTime(620, now, 0.05);
    }

    if (muteLoops || !this.enabled) {
      this.silenceVehicleLoopsNow();
    } else {
      this.setBoostActive(false);
      this.setBrakingSkid(false);
      this.setBallRolling(0);
    }
    this.setRainIntensity(0);
  }

  setLoopsMuted(muted: boolean) {
    if (this.loopsMuted === muted) return;
    this.loopsMuted = muted;
    if (this.ctx && this.crowdGain) {
      const now = this.ctx.currentTime;
      this.crowdGain.gain.cancelScheduledValues(now);
      this.crowdGain.gain.setTargetAtTime(muted || !this.enabled ? 0 : 0.14, now, 0.04);
    }
    if (muted || !this.enabled) {
      this.silenceVehicleLoopsNow();
    } else {
      this.lastAppliedSpeed = -1;
      this.applyCarSpeedMix(this.lastSpeedKmh);
    }
  }

  setRainIntensity(_intensity: number) {
    // Indoor roofed arena: no rain audio buffer allocated
  }

  setMood(isHype: boolean) {
    if (!this.ctx || !this.crowdGain || !this.crowdFilter) return;
    const now = this.ctx.currentTime;
    if (this.loopsMuted || !this.enabled) {
      this.crowdGain.gain.cancelScheduledValues(now);
      this.crowdGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }
    this.crowdGain.gain.linearRampToValueAtTime(isHype ? 0.28 : 0.14, now + 0.6);
    this.crowdFilter.frequency.linearRampToValueAtTime(isHype ? 920 : 600, now + 0.6);
  }

  private playGearShift(upshift: boolean) {
    if (!this.enabled || this.loopsMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastGearShiftAt < 0.30) return;
    this.lastGearShiftAt = now;

    if (upshift) {
      // Crisp sequential dog-box gear clunk + exhaust burble pop (zero synthetic sine beep)
      const thump = this.ctx.createOscillator();
      const thumpG = this.ctx.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(76, now);
      thump.frequency.exponentialRampToValueAtTime(38, now + 0.045);
      thumpG.gain.setValueAtTime(0.08, now);
      thumpG.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      thump.connect(thumpG);
      thumpG.connect(this.engineBusGain ?? this.masterGain);
      this.registerTransientNode(thump);
      thump.start(now);
      thump.stop(now + 0.055);

      if (this.sharedNoiseBuf) {
        const pop = this.ctx.createBufferSource();
        pop.buffer = this.sharedNoiseBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(340, now);
        bp.Q.value = 1.6;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.075, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        pop.connect(bp);
        bp.connect(g);
        g.connect(this.engineBusGain ?? this.masterGain);
        this.registerTransientNode(pop);
        pop.start(now, Math.random() * 0.4, 0.06);
      }
    }
  }

  private playTurboFlutter() {
    if (!this.enabled || this.loopsMuted || !this.ctx || !this.masterGain || !this.sharedNoiseBuf) return;
    const now = this.ctx.currentTime;
    // Soft warm low-mid wastegate blow-off release on boost release (zero harsh hiss)
    for (let i = 0; i < 2; i++) {
      const t0 = now + i * 0.055;
      const src = this.ctx.createBufferSource();
      src.buffer = this.sharedNoiseBuf;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(760 - i * 180, t0);
      lp.Q.value = 1.6;
      const g = this.ctx.createGain();
      const amp = 0.036 * (1 - i * 0.35);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(amp, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.048);
      src.connect(lp);
      lp.connect(g);
      g.connect(this.engineBusGain ?? this.masterGain);
      this.registerTransientNode(src);
      src.start(t0, Math.random() * 0.4, 0.052);
    }
  }

  private applyCarSpeedMix(speedKmh: number) {
    if (!this.ctx) return;
    const active = this.enabled && !this.loopsMuted;
    if (!active && !this.lastAppliedActive) return;
    if (
      active &&
      this.lastAppliedActive &&
      this.samplesLoaded &&
      Math.abs(speedKmh - this.lastAppliedSpeed) < 0.4
    ) {
      return;
    }
    this.lastAppliedSpeed = speedKmh;
    this.lastAppliedActive = active;

    const now = this.ctx.currentTime;
    const norm = Math.min(1, Math.max(0, speedKmh / 148));

    // 6-speed sequential racing gearbox RPM curve
    const gears = [0, 0.16, 0.34, 0.54, 0.74, 0.90, 1.02];
    let gear = 1;
    for (let i = 1; i < gears.length; i++) {
      if (norm >= gears[i - 1]) gear = i;
    }
    if (active && gear !== this.currentGear && speedKmh > 14) {
      this.playGearShift(gear > this.currentGear);
    }
    this.currentGear = active ? gear : 1;
    const gStart = gears[gear - 1];
    const gSpan = Math.max(0.12, gears[gear] - gStart);
    const gearLocal = Math.min(1, Math.max(0, (norm - gStart) / gSpan));
    const rpm = Math.min(1, norm * 0.42 + gearLocal * 0.58);

    if (
      this.samplesLoaded &&
      this.engineLowSrc &&
      this.engineLowGain &&
      this.engineMidSrc &&
      this.engineMidGain &&
      this.engineHighSrc &&
      this.engineHighGain
    ) {
      if (!active) {
        this.engineLowGain.gain.cancelScheduledValues(now);
        this.engineMidGain.gain.cancelScheduledValues(now);
        this.engineHighGain.gain.cancelScheduledValues(now);
        this.engineLowGain.gain.setTargetAtTime(0, now, 0.018);
        this.engineMidGain.gain.setTargetAtTime(0, now, 0.018);
        this.engineHighGain.gain.setTargetAtTime(0, now, 0.018);
        return;
      }
      const lowFade = Math.max(0, 1 - norm * 1.45);
      const midBell = Math.sin(Math.min(1, norm * 1.12) * Math.PI);
      const highFade = Math.max(0, (norm - 0.26) / 0.74);

      // Open exhaust lowpass & shift growl resonance as RPM & boost build
      if (this.engineWarmLp) {
        const boostOpen = this.boostActiveState ? 950 : 0;
        this.engineWarmLp.frequency.setTargetAtTime(780 + rpm * 2450 + boostOpen, now, 0.05);
      }
      if (this.enginePresence) {
        this.enginePresence.frequency.setTargetAtTime(420 + rpm * 520, now, 0.05);
        this.enginePresence.gain.setTargetAtTime(1.0 + rpm * 1.8, now, 0.05);
      }

      this.engineLowSrc.playbackRate.setTargetAtTime(0.92 + rpm * 0.62, now, 0.05);
      this.engineLowGain.gain.setTargetAtTime(0.05 + lowFade * 0.22, now, 0.05);

      this.engineMidSrc.playbackRate.setTargetAtTime(0.90 + rpm * 0.74, now, 0.05);
      this.engineMidGain.gain.setTargetAtTime(0.04 + midBell * 0.28, now, 0.05);

      this.engineHighSrc.playbackRate.setTargetAtTime(0.96 + rpm * 0.80, now, 0.05);
      this.engineHighGain.gain.setTargetAtTime(highFade * 0.30, now, 0.05);
    } else if (this.fallbackOsc && this.fallbackGain && this.fallbackFilter) {
      if (!active) {
        this.fallbackGain.gain.cancelScheduledValues(now);
        this.fallbackGain.gain.setTargetAtTime(0, now, 0.018);
        return;
      }
      this.fallbackOsc.frequency.setTargetAtTime(78 + rpm * 165, now, 0.06);
      this.fallbackFilter.frequency.setTargetAtTime(260 + rpm * 680, now, 0.06);
      this.fallbackGain.gain.setTargetAtTime(0.04 + norm * 0.09, now, 0.06);
    }
  }

  setCarSpeed(speedKmh: number) {
    this.lastSpeedKmh = speedKmh;
    this.applyCarSpeedMix(speedKmh);
  }

  setBoostActive(active: boolean) {
    const effective = this.enabled && !this.loopsMuted && active;
    if (this.boostActiveState === effective) return;
    const wasActive = this.boostActiveState;
    this.boostActiveState = effective;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.boostSampleGain) {
      this.boostSampleGain.gain.cancelScheduledValues(now);
      this.boostSampleGain.gain.setTargetAtTime(effective ? 0.42 : 0, now, effective ? 0.03 : 0.04);
    }
    if (this.boostNoiseGain && this.boostNoiseFilter) {
      this.boostNoiseGain.gain.cancelScheduledValues(now);
      this.boostNoiseGain.gain.setTargetAtTime(effective ? 0.075 : 0, now, effective ? 0.03 : 0.045);
      this.boostNoiseFilter.frequency.setTargetAtTime(effective ? 280 : 180, now, 0.06);
    }
    if (effective && !wasActive && this.masterGain && this.sharedNoiseBuf) {
      // Punchy rocket afterburner ignition WHOOMP on press
      const ig = this.ctx.createBufferSource();
      ig.buffer = this.sharedNoiseBuf;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(980, now);
      lp.frequency.exponentialRampToValueAtTime(220, now + 0.14);
      const igG = this.ctx.createGain();
      igG.gain.setValueAtTime(0.18, now);
      igG.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      ig.connect(lp);
      lp.connect(igG);
      igG.connect(this.sfxBusGain ?? this.masterGain);
      this.registerTransientNode(ig);
      ig.start(now, Math.random() * 0.3, 0.16);
    }
    if (wasActive && !effective && this.enabled && !this.loopsMuted && this.lastSpeedKmh > 35) {
      this.playTurboFlutter();
    }
  }

  setBrakingSkid(skidding: boolean) {
    const effective = this.enabled && !this.loopsMuted && skidding;
    if (this.brakingSkidState === effective) return;
    this.brakingSkidState = effective;
    if (!this.ctx || !this.brakeSampleGain) return;
    const now = this.ctx.currentTime;
    this.brakeSampleGain.gain.cancelScheduledValues(now);
    this.brakeSampleGain.gain.setTargetAtTime(effective ? 0.22 : 0, now, effective ? 0.04 : 0.025);
  }

  setBallRolling(speedMps: number) {
    if (!this.ctx || !this.rollGain || !this.rollFilter) return;
    const clamped = this.enabled && !this.loopsMuted ? Math.min(26, Math.max(0, speedMps)) : 0;
    if (Math.abs(clamped - this.lastRollSpeed) < 0.25 && clamped > 0) return;
    this.lastRollSpeed = clamped;
    const norm = clamped < 0.6 ? 0 : Math.min(1, (clamped - 0.6) / 18);
    const now = this.ctx.currentTime;
    this.rollGain.gain.setTargetAtTime(norm * 0.12, now, 0.07);
    this.rollFilter.frequency.setTargetAtTime(125 + norm * 160, now, 0.07);
  }

  private playOneShot(
    buf: AudioBuffer | null,
    volume: number,
    playbackRate = 1.0,
    maxDurationSec = 4.0,
    clarityBoost = false
  ): boolean {
    if (!this.enabled || !this.ctx || !this.masterGain || !buf) return false;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = playbackRate;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    const playLen = Math.min(buf.duration / Math.max(0.5, playbackRate), maxDurationSec);
    if (playLen > 0.14) {
      gain.gain.setValueAtTime(volume, now + Math.max(0.02, playLen - 0.12));
      gain.gain.exponentialRampToValueAtTime(0.001, now + playLen);
    }

    if (clarityBoost) {
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 240;
      const presence = this.ctx.createBiquadFilter();
      presence.type = 'peaking';
      presence.frequency.value = 1850;
      presence.Q.value = 0.9;
      presence.gain.value = 2.4;
      src.connect(hp);
      hp.connect(presence);
      presence.connect(gain);
    } else {
      src.connect(gain);
    }
    gain.connect(this.sfxBusGain ?? this.masterGain);
    this.registerTransientNode(src);
    src.start(now);
    src.stop(now + playLen + 0.04);
    return true;
  }

  playSupersonicBoom() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastSupersonicAt < 1.1) return;
    this.lastSupersonicAt = now;

    // Instant tight Mach-barrier shockwave boom (~0.28s) with ZERO lingering rising wind hiss!
    const played = this.playOneShot(
      this.supersonicBoomBuffer,
      0.56,
      0.98 + Math.random() * 0.04,
      0.32
    );

    if (!played) {
      const boomOsc = this.ctx.createOscillator();
      const boomGain = this.ctx.createGain();
      boomOsc.type = 'sine';
      boomOsc.frequency.setValueAtTime(128, now);
      boomOsc.frequency.exponentialRampToValueAtTime(32, now + 0.16);
      boomGain.gain.setValueAtTime(0.002, now);
      boomGain.gain.linearRampToValueAtTime(0.32, now + 0.005);
      boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      boomOsc.connect(boomGain);
      boomGain.connect(this.sfxBusGain ?? this.masterGain);
      if (this.reverbSend) boomGain.connect(this.reverbSend);
      this.registerTransientNode(boomOsc);
      boomOsc.start(now);
      boomOsc.stop(now + 0.2);
    }
  }

  playJumpFlip(isFlip: boolean) {
    if (!this.enabled || this.loopsMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastJumpFlipAt < 0.035) return;
    this.lastJumpFlipAt = now;

    const jitter = 0.97 + Math.random() * 0.06;
    const prebaked = isFlip ? this.flipSfxBuffer : this.jumpSfxBuffer;
    const played = this.playOneShot(
      prebaked,
      isFlip ? 0.56 : 0.48,
      jitter,
      isFlip ? 0.28 : 0.16
    );
    if (played) return;

    // Clean warm fallback if triggered during initial 3ms buffer render
    const thump = this.ctx.createOscillator();
    const thumpG = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime((isFlip ? 118 : 88) * jitter, now);
    thump.frequency.exponentialRampToValueAtTime(34, now + (isFlip ? 0.08 : 0.055));
    thumpG.gain.setValueAtTime(0.002, now);
    thumpG.gain.linearRampToValueAtTime(0.24, now + 0.004);
    thumpG.gain.exponentialRampToValueAtTime(0.001, now + (isFlip ? 0.09 : 0.065));
    thump.connect(thumpG);
    thumpG.connect(this.sfxBusGain ?? this.masterGain);
    this.registerTransientNode(thump);
    thump.start(now);
    thump.stop(now + 0.1);
  }

  playBoostPickup(isBig: boolean) {
    if (!this.enabled || this.loopsMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBoostPickupAt < 0.045) return;
    this.lastBoostPickupAt = now;

    const playedSample = this.playOneShot(
      this.boostPickupBuffer,
      isBig ? 0.62 : 0.40,
      isBig ? 0.96 : 1.15,
      isBig ? 0.42 : 0.26,
      true
    );

    if (isBig) {
      // Big 100% orb: deep magnetic canister lock-in + pressurized turbine surge (no ringtone chord!)
      const subOsc = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(108, now);
      subOsc.frequency.exponentialRampToValueAtTime(44, now + 0.14);
      subGain.gain.setValueAtTime(playedSample ? 0.18 : 0.28, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      subOsc.connect(subGain);
      subGain.connect(this.sfxBusGain ?? this.masterGain);
      this.registerTransientNode(subOsc);
      subOsc.start(now);
      subOsc.stop(now + 0.17);

      if (this.sharedNoiseBuf) {
        const surge = this.ctx.createBufferSource();
        surge.buffer = this.sharedNoiseBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(420, now);
        bp.frequency.exponentialRampToValueAtTime(1850, now + 0.16);
        bp.Q.value = 1.6;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.002, now);
        g.gain.linearRampToValueAtTime(0.14, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        surge.connect(bp);
        bp.connect(g);
        g.connect(this.sfxBusGain ?? this.masterGain);
        if (this.reverbSend) g.connect(this.reverbSend);
        this.registerTransientNode(surge);
        surge.start(now, Math.random() * 0.3, 0.24);
      }
    } else if (this.sharedNoiseBuf) {
      // Small +12 pad: sleek pressurized air-cell sip (no 880->1318Hz ringtone beep!)
      const sip = this.ctx.createBufferSource();
      sip.buffer = this.sharedNoiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(680, now);
      bp.frequency.exponentialRampToValueAtTime(1550, now + 0.085);
      bp.Q.value = 2.0;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.002, now);
      g.gain.linearRampToValueAtTime(playedSample ? 0.065 : 0.13, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      sip.connect(bp);
      bp.connect(g);
      g.connect(this.sfxBusGain ?? this.masterGain);
      this.registerTransientNode(sip);
      sip.start(now, Math.random() * 0.3, 0.12);
    }
  }

  private playCheerClip(buf: AudioBuffer | null, volume: number, maxDurationSec: number) {
    if (!this.enabled || !this.ctx || !this.masterGain || !buf) return;
    try {
      if (this.activeCheerSrc) {
        this.activeCheerSrc.onended = null;
        this.activeCheerSrc.stop();
        this.activeCheerSrc.disconnect();
        this.activeCheerSrc = null;
      }
    } catch {
      // ignore already stopped buffer
    }

    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.12);
    const playLen = Math.min(buf.duration, maxDurationSec);
    if (playLen > 0.8) {
      gain.gain.setValueAtTime(volume, now + playLen - 0.65);
      gain.gain.exponentialRampToValueAtTime(0.001, now + playLen);
    }

    src.connect(gain);
    gain.connect(this.crowdBusGain ?? this.masterGain);
    src.onended = () => {
      if (this.activeCheerSrc === src) this.activeCheerSrc = null;
      try {
        src.disconnect();
      } catch {
        // ignore
      }
    };
    src.start(now);
    src.stop(now + playLen + 0.05);
    this.activeCheerSrc = src;
  }

  triggerWaveCheer() {
    if (!this.enabled || this.loopsMuted || !this.ctx || !this.crowdGain || !this.crowdFilter) return;
    const now = this.ctx.currentTime;
    this.crowdGain.gain.cancelScheduledValues(now);
    this.crowdGain.gain.setValueAtTime(this.crowdGain.gain.value, now);
    this.crowdGain.gain.linearRampToValueAtTime(0.68, now + 0.9);
    this.crowdGain.gain.linearRampToValueAtTime(0.22, now + 3.8);

    this.crowdFilter.frequency.cancelScheduledValues(now);
    this.crowdFilter.frequency.setValueAtTime(this.crowdFilter.frequency.value, now);
    this.crowdFilter.frequency.linearRampToValueAtTime(1180, now + 0.9);
    this.crowdFilter.frequency.linearRampToValueAtTime(620, now + 3.8);

    this.playCheerClip(this.crowdWaveBuffer ?? this.goalCheerBuffer, 0.62, 4.2);
  }

  playNearGoalCheer(intensity: number) {
    if (!this.enabled || this.loopsMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastNearGoalCheerAt < 1.85) return;
    this.lastNearGoalCheerAt = now;

    const amt = Math.max(0.35, Math.min(1, intensity));
    if (this.crowdGain && this.crowdFilter) {
      this.crowdGain.gain.cancelScheduledValues(now);
      this.crowdGain.gain.setValueAtTime(this.crowdGain.gain.value, now);
      this.crowdGain.gain.linearRampToValueAtTime(0.45 + amt * 0.28, now + 0.25);
      this.crowdGain.gain.linearRampToValueAtTime(0.18, now + 1.65);

      this.crowdFilter.frequency.cancelScheduledValues(now);
      this.crowdFilter.frequency.setValueAtTime(this.crowdFilter.frequency.value, now);
      this.crowdFilter.frequency.linearRampToValueAtTime(1060 + amt * 360, now + 0.25);
      this.crowdFilter.frequency.linearRampToValueAtTime(640, now + 1.65);
    }

    const cheerBuf =
      amt > 0.65
        ? (this.crowdRoarBuffer ?? this.crowdYellBuffer ?? this.crowdWaveBuffer)
        : (this.crowdYellBuffer ?? this.crowdWaveBuffer);
    if (cheerBuf) {
      this.playCheerClip(cheerBuf, 0.34 + amt * 0.32, 2.1);
    }
  }

  private playCrowdCountdownPulse(intensity: number, isFinalGo: boolean) {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const stomp = this.ctx.createOscillator();
    const stompGain = this.ctx.createGain();
    stomp.type = 'sine';
    stomp.frequency.setValueAtTime(isFinalGo ? 115 : 92, now);
    stomp.frequency.exponentialRampToValueAtTime(36, now + 0.16);
    stompGain.gain.setValueAtTime(0.22 * intensity, now);
    stompGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    stomp.connect(stompGain);
    stompGain.connect(this.crowdBusGain ?? this.masterGain);
    this.registerTransientNode(stomp);
    stomp.start(now);
    stomp.stop(now + 0.2);

    if (this.crowdGain && this.crowdFilter) {
      this.crowdGain.gain.cancelScheduledValues(now);
      this.crowdGain.gain.setValueAtTime(this.crowdGain.gain.value, now);
      this.crowdGain.gain.linearRampToValueAtTime(
        Math.min(0.60, 0.24 + intensity * 0.30),
        now + 0.08
      );
      this.crowdGain.gain.linearRampToValueAtTime(0.16, now + (isFinalGo ? 1.2 : 0.7));
    }
  }

  playBallImpact(intensity: number, kind: BallImpactKind = 'car') {
    if (!this.enabled || !this.ctx || !this.masterGain || intensity <= 0.05) return;
    if (this.activeTransientNodes.size > 32) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBallImpactAt < 0.045) return;
    this.lastBallImpactAt = now;

    const clamped = Math.min(1, Math.max(0.08, intensity));
    const rate = 0.94 + Math.random() * 0.12;

    // 1. Surface-matched recorded acoustic ball impact sample
    const chosenBuf =
      kind === 'turf'
        ? (this.ballBounceBuffer ?? this.ballKickBuffer)
        : kind === 'wall'
          ? (clamped > 0.62 ? (this.ballHitHardBuffer ?? this.ballBounceBuffer) : (this.ballBounceBuffer ?? this.ballKickBuffer))
          : clamped > 0.50
            ? (this.ballHitHardBuffer ?? this.ballKickBuffer)
            : (this.ballKickBuffer ?? this.ballBounceBuffer);

    const sampleVol =
      kind === 'turf'
        ? 0.44 + clamped * 0.36
        : kind === 'post'
          ? 0.56 + clamped * 0.38
          : 0.60 + clamped * 0.40;
    this.playOneShot(chosenBuf, sampleVol, kind === 'wall' ? rate * 0.92 : rate, 0.72);

    const sendToReverb = (node: AudioNode, amount: number) => {
      if (!this.reverbSend || !this.ctx) return;
      const g = this.ctx.createGain();
      g.gain.value = amount;
      node.connect(g);
      g.connect(this.reverbSend);
    };

    // 2. Tight velocity-weighted acoustic sub-kick (clean pressurized ball thud, NO cartoon triangle boing!)
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    const baseSubHz = kind === 'turf' ? 78 : kind === 'wall' ? 88 : 104;
    subOsc.frequency.setValueAtTime(baseSubHz + clamped * 34, now);
    subOsc.frequency.exponentialRampToValueAtTime(34, now + (kind === 'turf' ? 0.075 : 0.095));
    subGain.gain.setValueAtTime((kind === 'turf' ? 0.14 : 0.18) + clamped * 0.24, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.105);
    subOsc.connect(subGain);
    subGain.connect(this.sfxBusGain ?? this.masterGain);
    this.registerTransientNode(subOsc);
    subOsc.start(now);
    subOsc.stop(now + 0.115);

    if (kind === 'post') {
      // Metallic steel goalpost CLANG harmonics + arena echo
      for (const [idx, freq] of [346, 684, 1088, 1595].entries()) {
        const mOsc = this.ctx.createOscillator();
        const mGain = this.ctx.createGain();
        mOsc.type = idx === 0 ? 'triangle' : 'sine';
        mOsc.frequency.setValueAtTime(freq * (0.985 + Math.random() * 0.03), now);
        mGain.gain.setValueAtTime((0.17 - idx * 0.035) * (0.45 + clamped * 0.65), now);
        mGain.gain.exponentialRampToValueAtTime(0.001, now + (0.44 - idx * 0.07));
        mOsc.connect(mGain);
        mGain.connect(this.sfxBusGain ?? this.masterGain);
        sendToReverb(mGain, 0.72);
        this.registerTransientNode(mOsc);
        mOsc.start(now);
        mOsc.stop(now + 0.46);
      }
    }

    // 3. Crisp leather/composite contact snap transient -> stadium dome reverb
    if (this.sharedNoiseBuf && (kind !== 'turf' || clamped > 0.35)) {
      const snapSrc = this.ctx.createBufferSource();
      snapSrc.buffer = this.sharedNoiseBuf;
      const snapFilter = this.ctx.createBiquadFilter();
      snapFilter.type = 'bandpass';
      snapFilter.frequency.setValueAtTime(
        (kind === 'post' ? 1750 : kind === 'wall' ? 920 : 1280) + clamped * 520,
        now
      );
      snapFilter.Q.value = kind === 'post' ? 2.4 : 1.15;
      const snapGain = this.ctx.createGain();
      snapGain.gain.setValueAtTime((kind === 'turf' ? 0.04 : 0.10) + clamped * 0.16, now);
      snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
      snapSrc.connect(snapFilter);
      snapFilter.connect(snapGain);
      snapGain.connect(this.sfxBusGain ?? this.masterGain);
      sendToReverb(snapGain, kind === 'wall' ? 0.48 : kind === 'car' ? 0.36 : 0.14);
      this.registerTransientNode(snapSrc);
      snapSrc.start(now, Math.random() * 0.4, 0.04);
    }
  }

  playCarBump(intensity: number) {
    if (!this.enabled || this.loopsMuted || !this.ctx || !this.masterGain) return;
    if (this.activeTransientNodes.size > 32) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCarBumpAt < 0.11) return;
    this.lastCarBumpAt = now;

    const amt = Math.min(1, Math.max(0.18, intensity));
    // Heavy metallic chassis impact thud
    const thud = this.ctx.createOscillator();
    const thudG = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(125 + amt * 35, now);
    thud.frequency.exponentialRampToValueAtTime(36, now + 0.10);
    thudG.gain.setValueAtTime(0.24 + amt * 0.26, now);
    thudG.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    thud.connect(thudG);
    thudG.connect(this.sfxBusGain ?? this.masterGain);
    this.registerTransientNode(thud);
    thud.start(now);
    thud.stop(now + 0.13);

    // Subtle damped bumper clank partials
    for (const freq of [420, 790]) {
      const mOsc = this.ctx.createOscillator();
      const mG = this.ctx.createGain();
      mOsc.type = 'sine';
      mOsc.frequency.setValueAtTime(freq * (0.95 + Math.random() * 0.1), now);
      mG.gain.setValueAtTime(0.055 * amt, now);
      mG.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      mOsc.connect(mG);
      mG.connect(this.sfxBusGain ?? this.masterGain);
      this.registerTransientNode(mOsc);
      mOsc.start(now);
      mOsc.stop(now + 0.10);
    }

    if (this.sharedNoiseBuf) {
      const crunch = this.ctx.createBufferSource();
      crunch.buffer = this.sharedNoiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1180 + amt * 580, now);
      bp.Q.value = 1.45;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.16 + amt * 0.24, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      crunch.connect(bp);
      bp.connect(cg);
      cg.connect(this.sfxBusGain ?? this.masterGain);
      if (this.reverbSend) cg.connect(this.reverbSend);
      this.registerTransientNode(crunch);
      crunch.start(now, Math.random() * 0.4, 0.095);
    }
  }

  playCarLand(impactSpeed: number) {
    if (!this.enabled || this.loopsMuted || !this.ctx || !this.masterGain) return;
    if (this.activeTransientNodes.size > 32) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCarLandAt < 0.14) return;
    this.lastCarLandAt = now;

    const amt = Math.min(1, Math.max(0.15, (impactSpeed - 1.8) / 14));
    // Hydraulic suspension compression thud
    const susp = this.ctx.createOscillator();
    const suspG = this.ctx.createGain();
    susp.type = 'sine';
    susp.frequency.setValueAtTime(78 + amt * 30, now);
    susp.frequency.exponentialRampToValueAtTime(28, now + 0.095);
    suspG.gain.setValueAtTime(0.18 + amt * 0.24, now);
    suspG.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    susp.connect(suspG);
    suspG.connect(this.sfxBusGain ?? this.masterGain);
    this.registerTransientNode(susp);
    susp.start(now);
    susp.stop(now + 0.12);

    // Subtle rubber tire touchdown slap
    if (this.sharedNoiseBuf && amt > 0.2) {
      const chirp = this.ctx.createBufferSource();
      chirp.buffer = this.sharedNoiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(780, now);
      bp.Q.value = 1.4;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.05 + amt * 0.10, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      chirp.connect(bp);
      bp.connect(cg);
      cg.connect(this.sfxBusGain ?? this.masterGain);
      this.registerTransientNode(chirp);
      chirp.start(now, Math.random() * 0.4, 0.06);
    }
  }

  playGoalExplosion(style: GoalExplosionId = 'classic') {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    this.duckMusic(2.6, 0.24);
    const now = this.ctx.currentTime;
    const isSingularity = style === 'singularity';
    const boomAt = isSingularity ? now + 0.78 : now;

    if (isSingularity) {
      // Gravity Bomb reverse suction vacuum sweep (0..0.78s) before cosmic detonation at 0.8s
      if (this.sharedNoiseBuf) {
        const vac = this.ctx.createBufferSource();
        vac.buffer = this.sharedNoiseBuf;
        const vacBp = this.ctx.createBiquadFilter();
        vacBp.type = 'bandpass';
        vacBp.Q.value = 2.8;
        vacBp.frequency.setValueAtTime(140, now);
        vacBp.frequency.exponentialRampToValueAtTime(1900, now + 0.76);
        const vacG = this.ctx.createGain();
        vacG.gain.setValueAtTime(0.02, now);
        vacG.gain.exponentialRampToValueAtTime(0.36, now + 0.74);
        vacG.gain.exponentialRampToValueAtTime(0.001, now + 0.80);
        vac.connect(vacBp);
        vacBp.connect(vacG);
        vacG.connect(this.sfxBusGain ?? this.masterGain);
        this.registerTransientNode(vac);
        vac.start(now, 0.1, 0.82);
      }
      const subSweep = this.ctx.createOscillator();
      const subSweepG = this.ctx.createGain();
      subSweep.type = 'sine';
      subSweep.frequency.setValueAtTime(42, now);
      subSweep.frequency.exponentialRampToValueAtTime(125, now + 0.76);
      subSweepG.gain.setValueAtTime(0.03, now);
      subSweepG.gain.exponentialRampToValueAtTime(0.30, now + 0.74);
      subSweepG.gain.exponentialRampToValueAtTime(0.001, now + 0.80);
      subSweep.connect(subSweepG);
      subSweepG.connect(this.sfxBusGain ?? this.masterGain);
      this.registerTransientNode(subSweep);
      subSweep.start(now);
      subSweep.stop(now + 0.82);
    }

    const playedExp = this.playOneShot(
      this.goalExplosionBuffer,
      0.84,
      style === 'dragon_nova' ? 0.90 : style === 'lightning' ? 1.06 : 1.0,
      2.6
    );
    this.playOneShot(this.hornBuffer, 0.34, 1.0, 1.7);
    this.playCheerClip(
      this.crowdRoarBuffer ?? this.goalCheerBuffer ?? this.crowdWaveBuffer,
      0.78,
      4.4
    );

    // Colossal cinematic stadium sub-bass detonation + warm blast rumble tail
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(104, boomAt);
    subOsc.frequency.exponentialRampToValueAtTime(24, boomAt + 0.92);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.setValueAtTime(playedExp ? 0.42 : 0.56, boomAt);
    subGain.gain.exponentialRampToValueAtTime(0.001, boomAt + 1.02);
    subOsc.connect(subGain);
    subGain.connect(this.sfxBusGain ?? this.masterGain);
    this.registerTransientNode(subOsc);
    subOsc.start(boomAt);
    subOsc.stop(boomAt + 1.05);

    if (this.sharedNoiseBuf) {
      const rumble = this.ctx.createBufferSource();
      rumble.buffer = this.sharedNoiseBuf;
      const rLp = this.ctx.createBiquadFilter();
      rLp.type = 'lowpass';
      rLp.frequency.setValueAtTime(720, boomAt);
      rLp.frequency.exponentialRampToValueAtTime(135, boomAt + 1.25);
      const rG = this.ctx.createGain();
      rG.gain.setValueAtTime(0.001, now);
      rG.gain.setValueAtTime(0.28, boomAt);
      rG.gain.exponentialRampToValueAtTime(0.001, boomAt + 1.35);
      rumble.connect(rLp);
      rLp.connect(rG);
      rG.connect(this.sfxBusGain ?? this.masterGain);
      if (this.reverbSend) rG.connect(this.reverbSend);
      this.registerTransientNode(rumble);
      rumble.start(boomAt, 0.15, 1.4);
    }

    // Cinematic style-specific realistic SFX layers (no raw 8-bit square/triangle beeps!)
    if (style === 'lightning' && this.sharedNoiseBuf) {
      for (const offset of [0, 0.08, 0.21, 0.38]) {
        const arc = this.ctx.createBufferSource();
        arc.buffer = this.sharedNoiseBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2600 - offset * 2400, boomAt + offset);
        bp.Q.value = 2.8;
        const ag = this.ctx.createGain();
        ag.gain.setValueAtTime(0.32, boomAt + offset);
        ag.gain.exponentialRampToValueAtTime(0.001, boomAt + offset + 0.13);
        arc.connect(bp);
        bp.connect(ag);
        ag.connect(this.sfxBusGain ?? this.masterGain);
        if (this.reverbSend) ag.connect(this.reverbSend);
        this.registerTransientNode(arc);
        arc.start(boomAt + offset, Math.random() * 0.35, 0.15);
      }
    } else if (style === 'golden_wave') {
      // Warm stadium brass/bell shimmer (filtered sine + reverb)
      for (const freq of [261.63, 392.0, 523.25, 659.25]) {
        const chime = this.ctx.createOscillator();
        const lp = this.ctx.createBiquadFilter();
        const cg = this.ctx.createGain();
        chime.type = 'sine';
        chime.frequency.setValueAtTime(freq, boomAt);
        lp.type = 'lowpass';
        lp.frequency.value = 1800;
        cg.gain.setValueAtTime(0.002, boomAt);
        cg.gain.linearRampToValueAtTime(0.085, boomAt + 0.04);
        cg.gain.exponentialRampToValueAtTime(0.001, boomAt + 1.25);
        chime.connect(lp);
        lp.connect(cg);
        cg.connect(this.sfxBusGain ?? this.masterGain);
        if (this.reverbSend) cg.connect(this.reverbSend);
        this.registerTransientNode(chime);
        chime.start(boomAt);
        chime.stop(boomAt + 1.3);
      }
    } else if (style === 'dragon_nova') {
      const roarOsc = this.ctx.createOscillator();
      const roarFilter = this.ctx.createBiquadFilter();
      const roarGain = this.ctx.createGain();
      roarOsc.type = 'sawtooth';
      roarOsc.frequency.setValueAtTime(118, boomAt);
      roarOsc.frequency.exponentialRampToValueAtTime(32, boomAt + 1.25);
      roarFilter.type = 'lowpass';
      roarFilter.frequency.setValueAtTime(680, boomAt);
      roarFilter.frequency.exponentialRampToValueAtTime(120, boomAt + 1.25);
      roarFilter.Q.value = 3.0;
      roarGain.gain.setValueAtTime(0.32, boomAt);
      roarGain.gain.exponentialRampToValueAtTime(0.001, boomAt + 1.3);
      roarOsc.connect(roarFilter);
      roarFilter.connect(roarGain);
      roarGain.connect(this.sfxBusGain ?? this.masterGain);
      if (this.reverbSend) roarGain.connect(this.reverbSend);
      this.registerTransientNode(roarOsc);
      roarOsc.start(boomAt);
      roarOsc.stop(boomAt + 1.35);
    } else if (style === 'sky_squadron') {
      // Twin jet squadron Doppler flyby roar
      this.playOneShot(this.supersonicBoomBuffer, 0.62, 0.96, 0.35);
      if (this.sharedNoiseBuf) {
        const jet = this.ctx.createBufferSource();
        jet.buffer = this.sharedNoiseBuf;
        const jBp = this.ctx.createBiquadFilter();
        jBp.type = 'bandpass';
        jBp.frequency.setValueAtTime(520, boomAt + 0.05);
        jBp.frequency.exponentialRampToValueAtTime(1150, boomAt + 0.35);
        jBp.frequency.exponentialRampToValueAtTime(240, boomAt + 1.2);
        jBp.Q.value = 1.05;
        const jG = this.ctx.createGain();
        jG.gain.setValueAtTime(0.002, boomAt + 0.05);
        jG.gain.linearRampToValueAtTime(0.28, boomAt + 0.32);
        jG.gain.exponentialRampToValueAtTime(0.001, boomAt + 1.25);
        jet.connect(jBp);
        jBp.connect(jG);
        jG.connect(this.sfxBusGain ?? this.masterGain);
        if (this.reverbSend) jG.connect(this.reverbSend);
        this.registerTransientNode(jet);
        jet.start(boomAt + 0.05, 0.1, 1.28);
      }
    } else if (style === 'phoenix_nova' && this.sharedNoiseBuf) {
      // Blazing firestorm wing-burst sweep
      const fire = this.ctx.createBufferSource();
      fire.buffer = this.sharedNoiseBuf;
      const fBp = this.ctx.createBiquadFilter();
      fBp.type = 'bandpass';
      fBp.frequency.setValueAtTime(380, boomAt);
      fBp.frequency.exponentialRampToValueAtTime(1600, boomAt + 0.35);
      fBp.frequency.exponentialRampToValueAtTime(280, boomAt + 1.25);
      fBp.Q.value = 1.4;
      const fG = this.ctx.createGain();
      fG.gain.setValueAtTime(0.26, boomAt);
      fG.gain.exponentialRampToValueAtTime(0.001, boomAt + 1.3);
      fire.connect(fBp);
      fBp.connect(fG);
      fG.connect(this.sfxBusGain ?? this.masterGain);
      if (this.reverbSend) fG.connect(this.reverbSend);
      this.registerTransientNode(fire);
      fire.start(boomAt, 0.2, 1.35);
    } else if (style === 'galaxy_vortex') {
      // Deep cosmic harmonic pad swell
      for (const [idx, freq] of [196.0, 293.66, 440.0, 587.33].entries()) {
        const gxOsc = this.ctx.createOscillator();
        const gxGain = this.ctx.createGain();
        gxOsc.type = 'sine';
        gxOsc.frequency.setValueAtTime(freq * 0.75, boomAt + idx * 0.05);
        gxOsc.frequency.exponentialRampToValueAtTime(freq, boomAt + 0.85);
        gxGain.gain.setValueAtTime(0.002, boomAt + idx * 0.05);
        gxGain.gain.linearRampToValueAtTime(0.08, boomAt + idx * 0.05 + 0.12);
        gxGain.gain.exponentialRampToValueAtTime(0.001, boomAt + 1.55);
        gxOsc.connect(gxGain);
        gxGain.connect(this.sfxBusGain ?? this.masterGain);
        if (this.reverbSend) gxGain.connect(this.reverbSend);
        this.registerTransientNode(gxOsc);
        gxOsc.start(boomAt + idx * 0.05);
        gxOsc.stop(boomAt + 1.6);
      }
    } else if (style === 'cyber_pulse') {
      // Smooth lowpassed cyber bass-drop + holographic power-sweep (zero harsh square waves!)
      const cyOsc = this.ctx.createOscillator();
      const cyLp = this.ctx.createBiquadFilter();
      const cyGain = this.ctx.createGain();
      cyOsc.type = 'sawtooth';
      cyOsc.frequency.setValueAtTime(220, boomAt);
      cyOsc.frequency.exponentialRampToValueAtTime(42, boomAt + 0.65);
      cyLp.type = 'lowpass';
      cyLp.frequency.setValueAtTime(1600, boomAt);
      cyLp.frequency.exponentialRampToValueAtTime(140, boomAt + 0.7);
      cyLp.Q.value = 3.5;
      cyGain.gain.setValueAtTime(0.24, boomAt);
      cyGain.gain.exponentialRampToValueAtTime(0.001, boomAt + 0.75);
      cyOsc.connect(cyLp);
      cyLp.connect(cyGain);
      cyGain.connect(this.sfxBusGain ?? this.masterGain);
      if (this.reverbSend) cyGain.connect(this.reverbSend);
      this.registerTransientNode(cyOsc);
      cyOsc.start(boomAt);
      cyOsc.stop(boomAt + 0.8);
    } else if (style === 'frost_shatter' && this.sharedNoiseBuf) {
      // Crystalline glacier shatter crackle bursts
      for (let k = 0; k < 5; k++) {
        const t0 = boomAt + k * 0.065;
        const ice = this.ctx.createBufferSource();
        ice.buffer = this.sharedNoiseBuf;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(2800 + k * 420, t0);
        hp.Q.value = 3.6;
        const ig = this.ctx.createGain();
        ig.gain.setValueAtTime(0.18 - k * 0.025, t0);
        ig.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
        ice.connect(hp);
        hp.connect(ig);
        ig.connect(this.sfxBusGain ?? this.masterGain);
        if (this.reverbSend) ig.connect(this.reverbSend);
        this.registerTransientNode(ice);
        ice.start(t0, Math.random() * 0.4, 0.15);
      }
    }

    if (this.crowdGain && this.crowdFilter) {
      this.crowdGain.gain.cancelScheduledValues(now);
      this.crowdGain.gain.setValueAtTime(this.crowdGain.gain.value, now);
      this.crowdGain.gain.linearRampToValueAtTime(0.68, now + 0.5);
      this.crowdGain.gain.linearRampToValueAtTime(0.18, now + 4.2);
    }
  }

  playDemolition() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    if (this.playOneShot(this.demoExplosionBuffer ?? this.goalExplosionBuffer, 0.90, 1.02, 2.2)) {
      this.playOneShot(this.crowdYellBuffer, 0.36, 1.0, 1.6);
      return;
    }
    const now = this.ctx.currentTime;
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sawtooth';
    subOsc.frequency.setValueAtTime(140, now);
    subOsc.frequency.exponentialRampToValueAtTime(26, now + 0.48);
    subGain.gain.setValueAtTime(0.5, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    subOsc.connect(subGain);
    subGain.connect(this.sfxBusGain ?? this.masterGain);
    this.registerTransientNode(subOsc);
    subOsc.start(now);
    subOsc.stop(now + 0.55);
  }

  playKickoffBeep(isGo: boolean) {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (isGo) {
      // Authoritative stadium kickoff brass-chord + referee whistle + crowd roar
      const oscA = this.ctx.createOscillator();
      const oscB = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      oscA.type = 'triangle';
      oscB.type = 'sine';
      oscA.frequency.setValueAtTime(329.63, now);
      oscB.frequency.setValueAtTime(659.25, now);
      lp.type = 'lowpass';
      lp.frequency.value = 1600;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.15, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.36);
      oscA.connect(lp);
      oscB.connect(lp);
      lp.connect(g);
      g.connect(this.sfxBusGain ?? this.masterGain);
      if (this.reverbSend) g.connect(this.reverbSend);
      this.registerTransientNode(oscA);
      this.registerTransientNode(oscB);
      oscA.start(now);
      oscB.start(now);
      oscA.stop(now + 0.38);
      oscB.stop(now + 0.38);
      this.playCrowdCountdownPulse(0.95, true);
      this.playOneShot(this.whistleBuffer, 0.48, 1.02, 0.85);
      this.playCheerClip(this.crowdWaveBuffer ?? this.goalCheerBuffer, 0.48, 1.8);
    } else {
      // Deep percussive stadium countdown thump + warm analog arena pulse for 3 - 2 - 1
      this.playCrowdCountdownPulse(0.68, false);
      const osc1 = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(293.66, now);
      lp.type = 'lowpass';
      lp.frequency.value = 1150;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
      osc1.connect(lp);
      lp.connect(gain);
      gain.connect(this.sfxBusGain ?? this.masterGain);
      if (this.reverbSend) gain.connect(this.reverbSend);
      this.registerTransientNode(osc1);
      osc1.start(now);
      osc1.stop(now + 0.24);
    }
  }

  playClockTick(secondsLeft: number) {
    if (!this.enabled || this.loopsMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Final 3 - 2 - 1 seconds: real stadium crowd countdown + deep broadcast stadium pulse
    if (secondsLeft === 3 || secondsLeft === 2 || secondsLeft === 1) {
      const cntBuf =
        secondsLeft === 3
          ? this.crowdCount3Buffer
          : secondsLeft === 2
            ? this.crowdCount2Buffer
            : this.crowdCount1Buffer;
      this.playOneShot(cntBuf, 0.86, 1.0, 0.95);
      this.playCrowdCountdownPulse(secondsLeft === 1 ? 1.0 : 0.78, secondsLeft === 1);

      const baseFreq = secondsLeft === 3 ? 329.63 : secondsLeft === 2 ? 392.0 : 523.25;
      const bodyOsc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const mainGain = this.ctx.createGain();
      bodyOsc.type = 'sine';
      bodyOsc.frequency.setValueAtTime(baseFreq, now);
      lp.type = 'lowpass';
      lp.frequency.value = 1200;
      mainGain.gain.setValueAtTime(0.0001, now);
      mainGain.gain.linearRampToValueAtTime(0.09, now + 0.012);
      mainGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.30);
      bodyOsc.connect(lp);
      lp.connect(mainGain);
      mainGain.connect(this.sfxBusGain ?? this.masterGain);
      if (this.reverbSend) mainGain.connect(this.reverbSend);
      this.registerTransientNode(bodyOsc);
      bodyOsc.start(now);
      bodyOsc.stop(now + 0.32);
      return;
    }

    // Subtle crisp arena scoreboard pulse for seconds 10..4
    const osc1 = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(349.23, now);
    lp.type = 'lowpass';
    lp.frequency.value = 1100;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);
    osc1.connect(lp);
    lp.connect(gain);
    gain.connect(this.sfxBusGain ?? this.masterGain);
    if (this.reverbSend) gain.connect(this.reverbSend);
    this.registerTransientNode(osc1);
    osc1.start(now);
    osc1.stop(now + 0.16);

    const intensity = Math.min(1.0, 0.5 + (11 - Math.min(10, secondsLeft)) * 0.05);
    this.playCrowdCountdownPulse(intensity, false);
  }

  playMatchEnd(playerWon: boolean) {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    this.duckMusic(3.2, 0.20);
    this.stopSceneAudio(true);
    this.playOneShot(this.whistleBuffer, 0.65, 0.96, 1.2);
    this.playOneShot(this.hornBuffer, 0.52, playerWon ? 1.0 : 0.88, 1.8);
    if (playerWon) {
      this.playCheerClip(
        this.crowdRoarBuffer ?? this.goalCheerBuffer ?? this.crowdWaveBuffer,
        0.90,
        4.4
      );
    } else {
      this.playCheerClip(this.crowdYellBuffer ?? this.crowdWaveBuffer, 0.45, 2.5);
    }
  }

  dispose() {
    this.stopActiveMusicSource();
    this.recordDest = null;
    try {
      this.activeCheerSrc?.stop();
    } catch {
      // ignore
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
