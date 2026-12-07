import type { SpeechSpeed, VoiceGender } from '../types';

const audioBlobUrlCache = new Map<string, string>();
const inFlightFetch = new Map<string, Promise<string>>();

let currentAudio: HTMLAudioElement | null = null;
let playbackToken = 0;

export function resolveVoiceGender(
  preference: VoiceGender,
  seedKey?: string
): 'female' | 'male' {
  if (preference === 'female' || preference === 'male') {
    return preference;
  }
  if (seedKey) {
    let hash = 0;
    for (let i = 0; i < seedKey.length; i++) {
      hash = (hash * 31 + seedKey.charCodeAt(i)) | 0;
    }
    return Math.abs(hash) % 2 === 0 ? 'female' : 'male';
  }
  return Math.random() < 0.5 ? 'female' : 'male';
}

function getStaticAudioUrl(kanaId: string, voice: 'female' | 'male'): string {
  return `/audio/${voice}/${kanaId}.mp3?v=3`;
}

async function fetchStaticAudioBlobUrl(
  kanaId: string,
  voice: 'female' | 'male'
): Promise<string> {
  const cacheKey = `${kanaId}:${voice}`;
  const cached = audioBlobUrlCache.get(cacheKey);
  if (cached) return cached;

  const existing = inFlightFetch.get(cacheKey);
  if (existing) return existing;

  const promise = (async () => {
    const res = await fetch(getStaticAudioUrl(kanaId, voice));
    if (!res.ok) {
      throw new Error('원어민 음성 파일을 불러오지 못했습니다.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    audioBlobUrlCache.set(cacheKey, url);
    return url;
  })();

  inFlightFetch.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    inFlightFetch.delete(cacheKey);
  }
}

export function prefetchKanaAudio(
  kanaId: string,
  voiceGender: VoiceGender,
  seedKey?: string
) {
  const resolved = resolveVoiceGender(voiceGender, seedKey);
  fetchStaticAudioBlobUrl(kanaId, resolved).catch(() => {
    // silent background prefetch
  });
}

export function stopCurrentAudio() {
  playbackToken += 1;
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
}

export async function speakKanaNative(
  kanaId: string,
  voiceGender: VoiceGender,
  speed: SpeechSpeed = 'normal',
  options?: {
    seedKey?: string;
    onLoading?: () => void;
    onStart?: (resolvedVoice: 'female' | 'male') => void;
    onEnd?: () => void;
    onError?: (message: string) => void;
  }
): Promise<void> {
  const myToken = ++playbackToken;
  const resolvedVoice = resolveVoiceGender(voiceGender, options?.seedKey);

  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }

  const cacheKey = `${kanaId}:${resolvedVoice}`;
  if (!audioBlobUrlCache.has(cacheKey)) {
    options?.onLoading?.();
  }

  try {
    const blobUrl = await fetchStaticAudioBlobUrl(kanaId, resolvedVoice);
    if (myToken !== playbackToken) return;

    const audio = new Audio(blobUrl);
    audio.playbackRate = speed === 'slow' ? 0.78 : 1.0;
    const audioWithPitch = audio as HTMLAudioElement & {
      preservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    if ('preservesPitch' in audioWithPitch) {
      audioWithPitch.preservesPitch = true;
    }
    if ('webkitPreservesPitch' in audioWithPitch) {
      audioWithPitch.webkitPreservesPitch = true;
    }

    currentAudio = audio;

    audio.onplay = () => {
      if (myToken === playbackToken) {
        options?.onStart?.(resolvedVoice);
      }
    };
    audio.onended = () => {
      if (myToken === playbackToken) {
        currentAudio = null;
        options?.onEnd?.();
      }
    };
    audio.onerror = () => {
      if (myToken === playbackToken) {
        currentAudio = null;
        options?.onError?.('오디오를 재생할 수 없습니다.');
      }
    };

    await audio.play();
  } catch (err: unknown) {
    if (myToken !== playbackToken) return;
    if (err instanceof DOMException && err.name === 'NotAllowedError') {
      options?.onEnd?.();
      return;
    }
    const msg =
      err instanceof Error ? err.message : '음성 재생 중 오류가 발생했습니다.';
    options?.onError?.(msg);
  }
}

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioContextClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playFeedbackTone(kind: 'correct' | 'wrong') {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  if (kind === 'correct') {
    const notes = [587.33, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.065 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.065 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.2);
    });
  } else {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.14);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }
}
