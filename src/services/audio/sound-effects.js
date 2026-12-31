/**
 * BIG TWO CLUB — Lightweight Retro Pixel Sound Effects (src/services/audio/sound-effects.js)
 * Uses Web Audio API (zero external audio files or dependencies) and strictly obeys SettingsManager
 * (`muteAll`, `sfxVolume`). Safe no-op in headless/Node environments.
 */

export class SoundEffectsService {
  constructor({ settingsManager } = {}) {
    this._settings = settingsManager;
    this._ctx = null;
  }

  _getGain() {
    const s = this._settings?.getAll?.() || {};
    if (s.muteAll) return 0;
    const vol = Number(s.sfxVolume ?? 75);
    return Math.max(0, Math.min(1, vol / 100)) * 0.14;
  }

  _getAudioContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this._ctx) {
      try {
        this._ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    return this._ctx;
  }

  _playTone(freq, durationSec, delaySec = 0, type = 'square') {
    const gainLevel = this._getGain();
    if (gainLevel <= 0) return;
    const ctx = this._getAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(gainLevel, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec);
    } catch {
      // Ignore autoplay blocks gracefully
    }
  }

  playVictoryFanfare() {
    this._playTone(523.25, 0.12, 0.0, 'square'); // C5
    this._playTone(659.25, 0.12, 0.12, 'square'); // E5
    this._playTone(783.99, 0.14, 0.24, 'square'); // G5
    this._playTone(1046.5, 0.28, 0.38, 'square'); // C6
  }

  playChatPing() {
    this._playTone(660, 0.07, 0.0, 'triangle');
  }
}
