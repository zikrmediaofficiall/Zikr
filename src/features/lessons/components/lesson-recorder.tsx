"use client";

import { useEffect, useRef, useState } from "react";

function pickMimeType(): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  for (const candidate of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    try {
      if (MediaRecorder.isTypeSupported(candidate)) return candidate;
    } catch {
      // Some WebViews expose MediaRecorder and throw from isTypeSupported.
    }
  }
  return null;
}

/**
 * Read the drill out loud and hear it back. The recording stays in the page:
 * it is never uploaded, which is what a person practising on their own expects.
 */
export function LessonRecorder() {
  const [supported, setSupported] = useState(true);
  const [recording, setRecording] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const stream = useRef<MediaStream | null>(null);

  useEffect(() => {
    setSupported(typeof MediaRecorder !== "undefined" && Boolean(pickMimeType()));
    return () => {
      stream.current?.getTracks().forEach((track) => track.stop());
      if (url) URL.revokeObjectURL(url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stop = () => {
    recorder.current?.stop();
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    setRecording(false);
  };

  const start = async () => {
    setError("");
    const mimeType = pickMimeType();
    if (!mimeType) {
      setError("المتصفح مش بيدعم التسجيل. جرّب من كروم أو سفاري.");
      return;
    }
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = media;
      chunks.current = [];
      const instance = new MediaRecorder(media, { mimeType });
      instance.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.current.push(event.data);
      };
      instance.onstop = () => {
        const blob = new Blob(chunks.current, { type: mimeType });
        setUrl((current) => {
          if (current) URL.revokeObjectURL(current);
          return URL.createObjectURL(blob);
        });
      };
      recorder.current = instance;
      instance.start();
      setRecording(true);
    } catch {
      setError("محتاج إذن الميكروفون عشان تسجل. افتح الإذن من إعدادات المتصفح وجرب تاني.");
      setRecording(false);
    }
  };

  return (
    <section className="rounded-2xl border border-brand-gold/30 bg-white p-5">
      <h2 className="text-lg font-bold text-[#8a6828]">سجّل التمرين</h2>
      <p className="mt-1 text-sm leading-7 text-brand-emeraldDeep/80">
        اقرأ التمرين بصوتك واسمعه. التسجيل بيفضل على جهازك، مش بيترفع ولا بيتحفظ على السيرفر.
      </p>
      {!supported ? (
        <p className="mt-3 text-xs leading-6 text-brand-emeraldDeep/60">المتصفح ده مش بيدعم التسجيل الصوتي.</p>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => (recording ? stop() : void start())}
            className={`min-h-11 rounded-full px-5 text-sm font-bold transition-colors ${
              recording ? "bg-[#a33a2a] text-white hover:bg-[#8c3223]" : "bg-brand-gold text-black hover:bg-[#e1c27d]"
            }`}
          >
            {recording ? "إيقاف التسجيل" : url ? "سجّل تاني" : "ابدأ التسجيل"}
          </button>
          {recording ? <span className="text-xs text-[#a33a2a]">جاري التسجيل…</span> : null}
        </div>
      )}
      {error ? <p className="mt-2 text-xs leading-6 text-[#8c3223]">{error}</p> : null}
      {url ? <audio controls src={url} className="mt-3 w-full" /> : null}
    </section>
  );
}
