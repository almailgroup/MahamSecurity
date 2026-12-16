"use client";

import { useCallback, useSyncExternalStore } from "react";

const KEY = "maham.sosSound";
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Three short high beeps with the Web Audio API (no sound file to load). */
function beep() {
  try {
    const AudioContextClass = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const now = context.currentTime;
    for (let index = 0; index < 3; index += 1) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "square";
      oscillator.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, now + index * 0.35);
      gain.gain.exponentialRampToValueAtTime(0.2, now + index * 0.35 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.35 + 0.25);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(now + index * 0.35);
      oscillator.stop(now + index * 0.35 + 0.3);
    }
    window.setTimeout(() => void context.close(), 1_500);
  } catch {
    // No sound is better than a broken page.
  }
}

/**
 * The person's own choice to hear a sound for new SOS alerts: off unless they turn it on, kept in
 * this browser only.
 */
export function useSosSound() {
  const on = useSyncExternalStore(subscribe, read, () => false);
  const setOn = useCallback((value: boolean) => {
    try {
      window.localStorage.setItem(KEY, value ? "on" : "off");
    } catch {
      // Private windows may refuse; the switch then only lasts for this page.
    }
    listeners.forEach((listener) => listener());
    if (value) beep();
  }, []);
  const play = useCallback(() => {
    if (read()) beep();
  }, []);
  return { on, setOn, play };
}
