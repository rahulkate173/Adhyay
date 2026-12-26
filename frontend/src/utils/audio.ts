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
