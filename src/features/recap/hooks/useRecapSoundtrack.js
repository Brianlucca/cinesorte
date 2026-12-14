import { useCallback, useEffect, useRef, useState } from "react";

const NOTES = [220, 261.63, 329.63, 392, 293.66, 349.23, 440, 392];

function scheduleTone(context, destination, frequency, startAt, duration, volume, type = "sine") {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  oscillator.connect(gain);
  gain.connect(destination);
  oscillator.start(startAt);
  oscillator.stop(startAt + duration + 0.05);
}

export function useRecapSoundtrack() {
  const audioRef = useRef(null);
  const [enabled, setEnabled] = useState(false);

  const start = useCallback(async () => {
    if (audioRef.current) {
      await audioRef.current.context.resume();
      audioRef.current.master.gain.cancelScheduledValues(audioRef.current.context.currentTime);
      audioRef.current.master.gain.setTargetAtTime(0.18, audioRef.current.context.currentTime, 0.25);
      setEnabled(true);
      return;
    }

    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;

    const context = new AudioContext();
    const master = context.createGain();
    const filter = context.createBiquadFilter();
    const compressor = context.createDynamicsCompressor();
    master.gain.setValueAtTime(0.0001, context.currentTime);
    master.gain.exponentialRampToValueAtTime(0.18, context.currentTime + 1.2);
    filter.type = "lowpass";
    filter.frequency.value = 1800;
    filter.Q.value = 0.7;
    master.connect(filter);
    filter.connect(compressor);
    compressor.connect(context.destination);

    let step = 0;
    const playStep = () => {
      const now = context.currentTime + 0.03;
      const frequency = NOTES[step % NOTES.length];
      scheduleTone(context, master, frequency, now, 1.35, 0.12, "triangle");
      scheduleTone(context, master, frequency * 2, now + 0.12, 0.8, 0.035, "sine");
      if (step % 4 === 0) scheduleTone(context, master, frequency / 2, now, 2.8, 0.09, "sine");
      step += 1;
    };

    playStep();
    const interval = window.setInterval(playStep, 720);
    audioRef.current = { context, master, interval };
    await context.resume();
    setEnabled(true);
  }, []);

  const toggle = useCallback(async () => {
    if (!audioRef.current) {
      await start();
      return;
    }

    const { context, master } = audioRef.current;
    await context.resume();
    const nextEnabled = !enabled;
    master.gain.cancelScheduledValues(context.currentTime);
    master.gain.setTargetAtTime(nextEnabled ? 0.18 : 0.0001, context.currentTime, 0.18);
    setEnabled(nextEnabled);
  }, [enabled, start]);

  useEffect(() => () => {
    if (!audioRef.current) return;
    window.clearInterval(audioRef.current.interval);
    audioRef.current.context.close().catch(() => {});
    audioRef.current = null;
  }, []);

  return { enabled, start, toggle };
}

