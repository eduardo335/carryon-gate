'use client';

let cachedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!cachedCtx) {
    try {
      cachedCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (cachedCtx.state === 'suspended') {
    cachedCtx.resume().catch(() => {});
  }
  return cachedCtx;
}

export function playGateSound(type: 'clank' | 'chime' | 'overload', muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  if (type === 'clank') {
    // Metallic boarding-gate sizer bar impact: low thud + sharp metallic ring
    const oscLow = ctx.createOscillator();
    const oscRing = ctx.createOscillator();
    const gainLow = ctx.createGain();
    const gainRing = ctx.createGain();

    oscLow.type = 'triangle';
    oscLow.frequency.setValueAtTime(160, now);
    oscLow.frequency.exponentialRampToValueAtTime(52, now + 0.16);
    gainLow.gain.setValueAtTime(0.32, now);
    gainLow.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    oscRing.type = 'square';
    oscRing.frequency.setValueAtTime(920, now);
    oscRing.frequency.exponentialRampToValueAtTime(410, now + 0.19);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1250, now);
    filter.Q.setValueAtTime(6, now);

    gainRing.gain.setValueAtTime(0.14, now);
    gainRing.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    oscLow.connect(gainLow).connect(ctx.destination);
    oscRing.connect(filter).connect(gainRing).connect(ctx.destination);
    oscLow.start(now);
    oscRing.start(now);
    oscLow.stop(now + 0.24);
    oscRing.stop(now + 0.22);
    return;
  }

  if (type === 'chime') {
    // Crisp 2-tone boarding pass chime (G5 -> C6)
    const tones = [
      { freq: 783.99, start: 0, dur: 0.22 },
      { freq: 1046.5, start: 0.12, dur: 0.34 },
    ];
    for (const t of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(t.freq, now + t.start);
      gain.gain.setValueAtTime(0.001, now + t.start);
      gain.gain.linearRampToValueAtTime(0.18, now + t.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t.start + t.dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + t.start);
      osc.stop(now + t.start + t.dur + 0.02);
    }
    return;
  }

  // Scale overload short double beep
  [0, 0.13].forEach((offset) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now + offset);
    gain.gain.setValueAtTime(0.08, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + 0.1);
  });
}

export function triggerHaptic(type: 'clank' | 'chime' | 'overload'): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  if (typeof navigator.vibrate !== 'function') return;
  try {
    if (type === 'clank') navigator.vibrate([45, 30, 80]);
    else if (type === 'chime') navigator.vibrate([25]);
    else navigator.vibrate([35, 35, 35]);
  } catch {
    // ignore unsupported haptic environments
  }
}
