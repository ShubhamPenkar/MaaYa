"use client";
import { useRef, useState, useEffect } from "react";
import { Mic } from "lucide-react";
import { copy } from "./copy";
import type { Locale } from "@/i18n/locales";
import { hear } from "./actions";
import type { Speech } from "./voice";
export function MicButton({
  lang,
  receive,
  disabled,
}: {
  lang: Locale;
  receive: (s: Speech | null) => void;
  disabled: boolean;
}) {
  const t = copy[lang];
  const active = useRef<MediaRecorder | null>(null),
    pressed = useRef(false),
    discard = useRef(false);
  const [state, set] = useState<"talk" | "listen" | "processing" | "micError">(
    "talk",
  );
  function end(cancel = false) {
    pressed.current = false;
    if (cancel) discard.current = true;
    const r = active.current;
    if (r && r.state === "recording") r.stop();
    r?.stream.getTracks().forEach((track) => track.stop());
  }
  useEffect(() => () => end(true), []);
  async function begin() {
    if (pressed.current || state === "processing" || disabled) return;
    pressed.current = true;
    discard.current = false;
    receive(null);
    set("listen");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!pressed.current) {
        stream.getTracks().forEach((t) => t.stop());
        set("talk");
        return;
      }
      const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
      active.current = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => chunks.push(e.data);
      const timer = setTimeout(() => end(), 12000);
      recorder.onstop = async () => {
        clearTimeout(timer);
        recorder.stream.getTracks().forEach((track) => track.stop());
        if (discard.current) {
          set("talk");
          return;
        }
        set("processing");
        const file = new File(chunks, "sample", { type: recorder.mimeType });
        const result = await hear(file, true).catch(() => null);
        if (!discard.current) receive(result);
        set(result ? "talk" : "micError");
      };
      recorder.start();
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      pressed.current = false;
      set("micError");
    }
  }
  return (
    <>
      <small>{t.demo}</small>
      <button
        type="button"
        className="logMic"
        disabled={disabled || state === "processing"}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          void begin();
        }}
        onPointerUp={() => end()}
        onPointerCancel={() => end(true)}
        onKeyDown={(e) => {
          if ([" ", "Enter"].includes(e.key) && !e.repeat) void begin();
        }}
        onKeyUp={(e) => {
          if ([" ", "Enter"].includes(e.key)) end();
        }}
      >
        <Mic size={18} aria-hidden /> {state === "micError" ? t.talk : t[state]}
      </button>
      {state === "micError" && <small role="alert">{t.micError}</small>}
    </>
  );
}
