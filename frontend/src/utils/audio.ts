let currentAudio: HTMLAudioElement | null = null;
let currentObjectUrl: string | null = null;

export function stopCurrentAudio(): void {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  if (currentObjectUrl) {
    URL.revokeObjectURL(currentObjectUrl);
    currentObjectUrl = null;
  }
}

export function playBase64Audio(
  base64Data: string,
  mimeType = 'audio/wav',
  onEnded?: () => void,
): HTMLAudioElement {
  stopCurrentAudio();

  const binary = atob(base64Data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);

  currentAudio = audio;
  currentObjectUrl = url;

  const cleanup = () => {
    if (currentObjectUrl === url) {
      URL.revokeObjectURL(url);
      currentObjectUrl = null;
    }
    if (currentAudio === audio) {
      currentAudio = null;
    }
    onEnded?.();
  };

  audio.addEventListener('ended', cleanup);
  audio.addEventListener('error', cleanup);
  void audio.play();
  return audio;
}

export type CoCSfxKind = 'select' | 'collect' | 'raid_horn' | 'level_up' | 'build';

let sharedAudioCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume();
  }
  return sharedAudioCtx;
}

export function playSfx(kind: CoCSfxKind): void {
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const tone = (freq: number, start: number, dur: number, type: OscillatorType, gainVal = 0.09) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(gainVal, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    };

    if (kind === 'select') {
      tone(190, now, 0.06, 'triangle', 0.08);
      tone(290, now + 0.02, 0.05, 'sine', 0.05);
    } else if (kind === 'collect') {
      tone(880, now, 0.1, 'sine', 0.09);
      tone(1174, now + 0.06, 0.14, 'sine', 0.09);
      tone(1568, now + 0.12, 0.18, 'triangle', 0.07);
    } else if (kind === 'raid_horn') {
      tone(146.8, now, 0.42, 'sawtooth', 0.08);
      tone(220, now + 0.08, 0.46, 'sawtooth', 0.07);
    } else if (kind === 'level_up') {
      tone(523.25, now, 0.12, 'triangle', 0.09);
      tone(659.25, now + 0.1, 0.12, 'triangle', 0.09);
      tone(783.99, now + 0.2, 0.14, 'triangle', 0.09);
      tone(1046.5, now + 0.3, 0.28, 'triangle', 0.11);
    } else if (kind === 'build') {
      tone(140, now, 0.08, 'square', 0.06);
      tone(160, now + 0.12, 0.09, 'square', 0.06);
      tone(520, now + 0.24, 0.16, 'triangle', 0.07);
    }
  } catch {
    // Audio playback may be restricted before user gesture
  }
}

export function getBestRecorderMimeType(): string {
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}
