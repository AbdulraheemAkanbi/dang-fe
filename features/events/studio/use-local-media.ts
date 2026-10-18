"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface DeviceOption {
  id: string;
  label: string;
}

export interface LocalMedia {
  stream: MediaStream | null;
  camOn: boolean;
  micOn: boolean;
  /** Why the camera/mic couldn't start, for the fallback message. */
  error: "denied" | "unavailable" | null;
  cameras: DeviceOption[];
  mics: DeviceOption[];
  speakers: DeviceOption[];
  cameraId: string;
  micId: string;
  speakerId: string;
  /** 0–1 microphone input level. */
  level: number;
  toggleCam: () => void;
  toggleMic: () => void;
  selectCamera: (id: string) => void;
  selectMic: (id: string) => void;
  selectSpeaker: (id: string) => void;
  testSpeaker: () => void;
  retry: () => void;
  /** Release the camera and microphone (e.g. once the stream has ended). */
  stop: () => void;
}

function toOptions(list: MediaDeviceInfo[], kind: MediaDeviceKind, fallback: string): DeviceOption[] {
  return list
    .filter((d) => d.kind === kind)
    .map((d, i) => ({ id: d.deviceId, label: d.label || `${fallback} ${i + 1}` }));
}

/**
 * Local camera + microphone for the host preview and stage. This is browser-only
 * (getUserMedia); publishing to viewers happens in the streaming SDK, which takes
 * these tracks.
 */
export function useLocalMedia(): LocalMedia {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [camOn, setCamOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [error, setError] = useState<LocalMedia["error"]>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [cameraId, setCameraId] = useState("");
  const [micId, setMicId] = useState("");
  const [speakerId, setSpeakerId] = useState("default");
  const [level, setLevel] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const streamRef = useRef<MediaStream | null>(null);

  // (Re)acquire whenever the chosen devices change.
  useEffect(() => {
    let cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      queueMicrotask(() => setError("unavailable"));
      return;
    }
    navigator.mediaDevices
      .getUserMedia({
        video: cameraId ? { deviceId: { exact: cameraId } } : true,
        audio: micId ? { deviceId: { exact: micId } } : true,
      })
      .then(async (s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = s;
        s.getVideoTracks().forEach((t) => (t.enabled = camOn));
        s.getAudioTracks().forEach((t) => (t.enabled = micOn));
        setStream(s);
        setError(null);
        setDevices(await navigator.mediaDevices.enumerateDevices());
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(e instanceof DOMException && e.name === "NotAllowedError" ? "denied" : "unavailable");
        setCamOn(false);
        setMicOn(false);
      });
    return () => {
      cancelled = true;
    };
    // camOn/micOn are applied to the new tracks but must not trigger re-acquisition.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraId, micId, attempt]);

  // Stop everything when the studio unmounts.
  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  // Mic level meter.
  useEffect(() => {
    const track = stream?.getAudioTracks()[0];
    if (!stream || !track) return;
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const buf = new Uint8Array(analyser.frequencyBinCount);
    const id = setInterval(() => {
      analyser.getByteTimeDomainData(buf);
      let peak = 0;
      for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
      setLevel(track.enabled ? Math.min(1, peak / 64) : 0);
    }, 100);
    return () => {
      clearInterval(id);
      void ctx.close();
    };
  }, [stream]);

  const toggleCam = useCallback(() => {
    setCamOn((on) => {
      streamRef.current?.getVideoTracks().forEach((t) => (t.enabled = !on));
      return !on;
    });
  }, []);

  const toggleMic = useCallback(() => {
    setMicOn((on) => {
      streamRef.current?.getAudioTracks().forEach((t) => (t.enabled = !on));
      return !on;
    });
  }, []);

  const testSpeaker = useCallback(() => {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 660;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
    osc.onended = () => void ctx.close();
  }, []);

  const currentCamera = stream?.getVideoTracks()[0]?.getSettings().deviceId ?? cameraId;
  const currentMic = stream?.getAudioTracks()[0]?.getSettings().deviceId ?? micId;

  return {
    stream,
    camOn,
    micOn,
    error,
    cameras: toOptions(devices, "videoinput", "Camera"),
    mics: toOptions(devices, "audioinput", "Microphone"),
    speakers: toOptions(devices, "audiooutput", "Speaker"),
    cameraId: currentCamera,
    micId: currentMic,
    speakerId,
    level,
    toggleCam,
    toggleMic,
    selectCamera: setCameraId,
    selectMic: setMicId,
    selectSpeaker: setSpeakerId,
    testSpeaker,
    stop: () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setStream(null);
    },
    retry: () => {
      setCamOn(true);
      setMicOn(true);
      setAttempt((a) => a + 1);
    },
  };
}
