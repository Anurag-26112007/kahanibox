"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type {
  Category,
  LanguageCode,
  PipelineEvent,
  StepId,
  StepStatus,
  StoryResult,
} from "./api/story/route"; // types only, erased at build time

/* ================================================================== */
/* Constants                                                           */
/* ================================================================== */

const MAX_RECORD_SECONDS = 28;
const MAX_UPLOAD_SECONDS = 30;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_TEXT_CHARS = 4000;
const STORAGE_KEY = "kahanibox:memories:v1";

const LANGUAGES: Record<LanguageCode, { name: string; native: string }> = {
  "hi-IN": { name: "Hindi", native: "हिन्दी" },
  "bn-IN": { name: "Bengali", native: "বাংলা" },
  "ta-IN": { name: "Tamil", native: "தமிழ்" },
  "te-IN": { name: "Telugu", native: "తెలుగు" },
  "mr-IN": { name: "Marathi", native: "मराठी" },
  "gu-IN": { name: "Gujarati", native: "ગુજરાતી" },
  "kn-IN": { name: "Kannada", native: "ಕನ್ನಡ" },
  "ml-IN": { name: "Malayalam", native: "മലയാളം" },
  "pa-IN": { name: "Punjabi", native: "ਪੰਜਾਬੀ" },
  "od-IN": { name: "Odia", native: "ଓଡ଼ିଆ" },
  "en-IN": { name: "English", native: "English" },
};

const STARTERS = [
  { who: "Dadi", ask: "Ask Dadi about her favourite childhood festival" },
  { who: "Papa", ask: "Ask Papa about his first job" },
  { who: "Mummy", ask: "Ask Mummy for a secret family recipe" },
  { who: "Dadaji", ask: "Ask a grandparent for one life lesson" },
  { who: "Nani", ask: "Ask Nani how she met Nana" },
];

const STEPS: { id: StepId; label: string }[] = [
  { id: "listen", label: "Listening with Saaras v4" },
  { id: "craft", label: "Crafting Story with Sarvam 105B" },
  { id: "translate", label: "Translating with Mayura" },
  { id: "voice", label: "Voicing Keepsake with Bulbul v4 Flash" },
];

const CATEGORY_STYLES: Record<Category, string> = {
  Childhood: "bg-amber/25 text-ink",
  "Family Recipe": "bg-terracotta/15 text-terracotta",
  "Life Lesson": "bg-leaf/15 text-leaf",
  Festival: "bg-terracotta text-paper",
  Memory: "bg-ink/10 text-ink",
};

/* ================================================================== */
/* Memory book storage (localStorage with quota fallback)              */
/* ================================================================== */

type MemoryCard = StoryResult & {
  id: string;
  sample?: boolean;
  audioDropped?: boolean;
};

interface Book {
  cards: MemoryCard[];
  notice: string | null;
}

const SAMPLES: MemoryCard[] = [
  {
    id: "sample-diwali",
    sample: true,
    speakerName: "Dadi",
    language: "hi-IN",
    detectedLanguage: null,
    translationLanguage: "en-IN",
    transcript: "",
    title: "दीयों वाली दिवाली",
    category: "Festival",
    oneLineSummary: "दादी को बचपन की दिवाली की तैयारी याद आती है।",
    polishedStory:
      "हमारे बचपन में दिवाली की तैयारी कई दिन पहले शुरू हो जाती थी। कुम्हार काका के यहाँ से मिट्टी के नए दीये आते और हम बच्चे उन्हें पानी में भिगोकर धूप में सुखाते। शाम को माँ रुई की बत्तियाँ बनातीं और मैं सबसे पहला दीया तुलसी के पास रखती। तब रोशनी कम थी, पर पूरा आँगन अपना लगता था।",
    translatedStory:
      "When we were children, getting ready for Diwali began days ahead. New clay lamps came from the potter, and we children soaked them in water and dried them in the sun. In the evening Mother rolled cotton wicks, and I set the very first lamp beside the tulsi plant. There was less light then, but the whole courtyard felt like ours.",
    audioBase64: null,
    warnings: [],
    createdAt: "2026-11-08T13:00:00.000Z",
  },
  {
    id: "sample-rasam",
    sample: true,
    speakerName: "Amma",
    language: "ta-IN",
    detectedLanguage: null,
    translationLanguage: "en-IN",
    transcript: "",
    title: "அம்மாவின் ரசம்",
    category: "Family Recipe",
    oneLineSummary: "ரசத்தைக் கொதிக்க விடாத அம்மாவின் பக்குவம்.",
    polishedStory:
      "எங்கள் வீட்டு ரசத்தின் ரகசியம் பொடியில் இல்லை, பொறுமையில் இருக்கிறது. புளித் தண்ணீரில் தக்காளியைக் கையால் நன்றாகப் பிசைந்து விடுவேன். மிளகையும் சீரகத்தையும் அப்போதே இடித்துச் சேர்ப்பேன். ரசம் நுரைத்து வரும்போதே அடுப்பை அணைத்துவிட வேண்டும். என் அம்மா எனக்கு இப்படித்தான் கற்றுக் கொடுத்தார்.",
    translatedStory:
      "The secret of our rasam is not in the powder, it is in patience. I mash the tomatoes well into the tamarind water by hand. I pound the pepper and cumin fresh and add them. Turn off the stove as soon as the rasam froths up. This is how my mother taught me.",
    audioBase64: null,
    warnings: [],
    createdAt: "2026-10-18T06:30:00.000Z",
  },
];

let book: Book | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

function isCard(value: unknown): value is MemoryCard {
  const card = value as Partial<MemoryCard> | null;
  return (
    !!card &&
    typeof card.id === "string" &&
    typeof card.polishedStory === "string" &&
    typeof card.language === "string" &&
    card.language in LANGUAGES
  );
}

function loadBook(): Book {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
    // First visit: show the samples. An emptied book stays empty.
    if (raw === null) return { cards: SAMPLES, notice: null };
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("not a list");
    return { cards: parsed.filter(isCard), notice: null };
  } catch (err) {
    console.error("[kahanibox] could not read saved memories", err);
    try {
      if (raw) window.localStorage.setItem(`${STORAGE_KEY}:backup`, raw);
    } catch {
      // Storage is blocked or full; nothing more we can do.
    }
    return {
      cards: SAMPLES,
      notice: "Saved memories couldn't be opened in this browser. Showing samples instead.",
    };
  }
}

/** Saves the cards. If storage is full, gives up the oldest audio first. */
function persist(cards: MemoryCard[]): string | null {
  const copy = [...cards];
  let dropped = 0;

  for (;;) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(copy));
      return dropped
        ? `Storage is full. ${dropped} older narration${dropped > 1 ? "s" : ""} won't be here after a reload, so download the MP3s you want to keep.`
        : null;
    } catch {
      // Cards are newest first, so search from the end.
      let index = copy.length - 1;
      while (index >= 0 && !copy[index].audioBase64) index--;
      if (index < 0) {
        return "This browser couldn't save your memory book. New changes will be lost on reload.";
      }
      copy[index] = { ...copy[index], audioBase64: null, audioDropped: true };
      dropped++;
    }
  }
}

function updateBook(change: (cards: MemoryCard[]) => MemoryCard[]) {
  const cards = change((book ??= loadBook()).cards);
  // The in-memory copy keeps all audio for this visit, even if storage can't.
  book = { cards, notice: persist(cards) };
  emit();
}

function subscribe(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      book = null; // changed in another tab
      emit();
    }
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const getBook = () => (book ??= loadBook());
const getServerBook = () => null; // nothing to show while prerendering

/* ================================================================== */
/* Small utilities                                                     */
/* ================================================================== */

function pauseAllAudio(except?: HTMLAudioElement) {
  document.querySelectorAll("audio").forEach((audio) => {
    if (audio !== except) audio.pause();
  });
}

function formatDate(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

function downloadMp3(card: MemoryCard) {
  if (!card.audioBase64) return;
  const bytes = Uint8Array.from(atob(card.audioBase64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" }));
  const slug = card.speakerName.replace(/[^\p{L}\p{M}\p{N}]+/gu, "-") || "memory";
  const link = document.createElement("a");
  link.href = url;
  link.download = `kahanibox-${slug}-${card.createdAt.slice(0, 10)}.mp3`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // navigator.clipboard is missing on plain-http LAN addresses.
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

/** Returns the clip length in seconds, or null if the browser can't decode it. */
async function audioSeconds(file: File): Promise<number | null> {
  try {
    // decodeAudioData also works for WebM files that carry no duration header.
    const context = new AudioContext();
    try {
      return (await context.decodeAudioData(await file.arrayBuffer())).duration;
    } finally {
      await context.close();
    }
  } catch {
    return null;
  }
}

/* ================================================================== */
/* Audio clip + recorder hooks                                         */
/* ================================================================== */

interface Clip {
  file: File;
  url: string;
}

function useClip() {
  const [clip, setClip] = useState<Clip | null>(null);

  useEffect(() => {
    if (!clip) return;
    return () => URL.revokeObjectURL(clip.url);
  }, [clip]);

  const set = (file: File | null) =>
    setClip(file ? { file, url: URL.createObjectURL(file) } : null);

  return [clip, set] as const;
}

function useRecorder(onClip: (file: File) => void, onError: (message: string) => void) {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | undefined>(undefined);
  const startingRef = useRef(false);
  const aliveRef = useRef(true);

  const stop = () => {
    window.clearInterval(timerRef.current);
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  };

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      // Leaving the page: release the microphone and discard the take.
      aliveRef.current = false;
      window.clearInterval(timerRef.current);
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        recorder.onstop = null;
        recorder.stop();
      }
      recorder?.stream.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const start = async () => {
    if (startingRef.current || secondsLeft !== null) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      onError("Recording needs a modern browser on localhost or https. Try Upload or Type.");
      return;
    }

    startingRef.current = true;
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!aliveRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((type) =>
        MediaRecorder.isTypeSupported(type),
      );
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onstop = () => {
        window.clearInterval(timerRef.current);
        recorder.stream.getTracks().forEach((track) => track.stop());
        setSecondsLeft(null);
        const type = (recorder.mimeType || mimeType || "audio/webm").split(";")[0];
        const extension = type.split("/")[1] || "webm";
        if (chunks.length) onClip(new File(chunks, `memory.${extension}`, { type }));
        else onError("Nothing was recorded. Please try again.");
      };

      pauseAllAudio();
      recorder.start();
      recorderRef.current = recorder;
      setSecondsLeft(MAX_RECORD_SECONDS);

      const endsAt = Date.now() + MAX_RECORD_SECONDS * 1000;
      timerRef.current = window.setInterval(() => {
        const left = Math.ceil((endsAt - Date.now()) / 1000);
        if (left <= 0) stop();
        else setSecondsLeft(left);
      }, 200);
    } catch (err) {
      console.error("[kahanibox] microphone", err);
      stream?.getTracks().forEach((track) => track.stop());
      onError("The microphone isn't available. Allow access in your browser, or use Upload or Type.");
    } finally {
      startingRef.current = false;
    }
  };

  return { secondsLeft, start, stop };
}

/* ================================================================== */
/* Page                                                                */
/* ================================================================== */

type Tab = "record" | "upload" | "type";
type Progress = Partial<Record<StepId, StepStatus>>;

const TABS: { id: Tab; label: string }[] = [
  { id: "record", label: "Record voice" },
  { id: "upload", label: "Upload audio" },
  { id: "type", label: "Type or paste" },
];

const fieldClass =
  "mt-1 w-full rounded-md border border-line bg-white/70 px-3 py-2 text-base text-ink placeholder:text-muted/70";
const primaryButton =
  "rounded-md bg-terracotta px-5 py-2.5 font-semibold text-paper hover:bg-terracotta/90 disabled:cursor-not-allowed disabled:opacity-45";
const quietButton =
  "rounded-md border border-line bg-paper px-3 py-1.5 text-sm font-medium hover:border-terracotta disabled:cursor-not-allowed disabled:opacity-45";

export default function Home() {
  const saved = useSyncExternalStore(subscribe, getBook, getServerBook);

  const [speaker, setSpeaker] = useState("");
  const [language, setLanguage] = useState<LanguageCode | "auto">("hi-IN");
  const [starter, setStarter] = useState<(typeof STARTERS)[number] | null>(null);
  const [tab, setTab] = useState<Tab>("record");
  const [text, setText] = useState("");
  const [recording, setRecording] = useClip();
  const [upload, setUpload] = useClip();
  const [checkingUpload, setCheckingUpload] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const uploadRequest = useRef(0);
  const statusRef = useRef<HTMLDivElement>(null);

  // Keep the live steps (and any error) on screen while a story is being made.
  useEffect(() => {
    if (progress || error) statusRef.current?.scrollIntoView({ block: "nearest" });
  }, [progress, error]);

  const recorder = useRecorder(setRecording, setError);
  const isRecording = recorder.secondsLeft !== null;

  const clip = tab === "record" ? recording : tab === "upload" ? upload : null;
  const hasInput = tab === "type" ? text.trim().length > 0 : clip !== null;
  const missing = !speaker.trim()
    ? "Add who is speaking."
    : !hasInput
      ? tab === "record"
        ? "Record their answer first."
        : tab === "upload"
          ? "Choose an audio file first."
          : "Type the memory first."
      : tab === "type" && language === "auto"
        ? "Pick a language for typed memories."
        : null;

  function pickStarter(next: (typeof STARTERS)[number]) {
    // Fill the name unless the user has typed their own.
    if (!speaker.trim() || speaker === starter?.who) setSpeaker(next.who);
    setStarter(next);
    nameRef.current?.focus({ preventScroll: true });
    nameRef.current?.scrollIntoView({ block: "center" });
  }

  async function chooseFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = ""; // allow choosing the same file again
    if (!file) return;

    const request = ++uploadRequest.current;
    setError(null);
    setUpload(null);
    setCheckingUpload(false);

    if (!/\.(wav|mp3|webm)$/i.test(file.name)) {
      setError("Choose a .wav, .mp3, or .webm file.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError("That file is over 10 MB. Trim it to 30 seconds or less.");
      return;
    }

    setCheckingUpload(true);
    const seconds = await audioSeconds(file);
    if (request !== uploadRequest.current) return;
    setCheckingUpload(false);

    if (seconds !== null && seconds > MAX_UPLOAD_SECONDS) {
      setError(`That clip is ${Math.ceil(seconds)} seconds long. Trim it to 30 seconds or less.`);
      return;
    }
    setUpload(file);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (missing || busy || isRecording) return;

    const form = new FormData();
    form.append("speakerName", speaker.trim());
    form.append("language", language);
    if (starter) form.append("prompt", starter.ask);
    if (clip) form.append("file", clip.file);
    else form.append("text", text.trim());

    setBusy(true);
    setDone(false);
    setError(null);
    setProgress({});
    pauseAllAudio();

    let finished = false;

    const handle = (message: PipelineEvent) => {
      if (message.type === "step") {
        setProgress((p) => ({ ...p, [message.step]: message.status }));
      } else if (message.type === "result") {
        finished = true;
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        updateBook((cards) => [{ ...message.data, id }, ...cards]);
        setText("");
        setRecording(null);
        setUpload(null);
        setStarter(null);
        setDone(true);
        requestAnimationFrame(() =>
          document.getElementById(id)?.scrollIntoView({ block: "start" }),
        );
      } else {
        finished = true;
        setError(message.message);
        // Keep the transcribed words so a retry doesn't need a new recording.
        if (clip && message.transcript) {
          setText(message.transcript);
          setTab("type");
          setError(`${message.message} The words we heard are in the text box, ready to retry.`);
        }
      }
    };

    try {
      const response = await fetch("/api/story", { method: "POST", body: form });
      if (!response.ok || !response.body) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? `The server returned an error (${response.status}).`);
      }

      // The route streams one JSON event per line.
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done: ended } = await reader.read();
        buffer += decoder.decode(value, { stream: !ended });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        lines.filter(Boolean).forEach((line) => handle(JSON.parse(line) as PipelineEvent));
        if (ended) break;
      }
      if (!finished) throw new Error("The connection closed before the story was ready.");
    } catch (err) {
      console.error("[kahanibox] submit", err);
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setProgress((p) =>
        Object.fromEntries(
          Object.entries(p ?? {}).map(([step, s]) => [step, s === "active" ? "failed" : s]),
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
      <header className="max-w-2xl">
        <h1 className="font-display text-5xl leading-none text-terracotta sm:text-6xl">KahaniBox</h1>
        <p className="mt-3 text-lg leading-relaxed text-muted">
          Call someone at home today. Keep the story they tell you, in their language and yours.
        </p>
      </header>

      {/* ---------------- Call starters ---------------- */}
      <section aria-labelledby="starters-title" className="mt-7">
        <h2 id="starters-title" className="font-hand text-xl font-bold">
          What will you ask them?
        </h2>
        <ul className="-mx-4 mt-2 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 pt-1 sm:mx-0 sm:scroll-px-1 sm:px-1">
          {STARTERS.map((item, i) => (
            <li key={item.ask} className="w-52 shrink-0 snap-start">
              <button
                type="button"
                aria-pressed={starter?.ask === item.ask}
                disabled={busy}
                onClick={() => pickStarter(item)}
                className={`h-full w-full border border-line bg-paper px-4 py-3 text-left font-hand text-lg leading-snug shadow-[2px_3px_0_var(--color-line)] aria-pressed:border-terracotta aria-pressed:bg-amber/30 ${
                  i % 2 ? "rotate-1" : "-rotate-1"
                }`}
              >
                {item.ask}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <main className="mt-6 grid items-start gap-8 lg:grid-cols-[400px_minmax(0,1fr)]">
        {/* ---------------- Compose ---------------- */}
        <form
          onSubmit={submit}
          aria-label="New memory"
          className="border-t-4 border-terracotta bg-paper p-5 shadow-[0_10px_30px_-18px_rgb(54_36_26/0.5)] lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto"
        >
          <h2 className="font-display text-2xl">New memory</h2>

          {starter && (
            <div className="mt-3 border-l-4 border-amber bg-amber/15 px-3 py-2">
              <p className="font-hand text-lg leading-snug">{starter.ask}</p>
              <p className="text-sm text-muted">
                Call on speaker from another phone and record here, or type their answer afterwards.
              </p>
              <button
                type="button"
                onClick={() => setStarter(null)}
                className="text-sm font-medium text-terracotta underline"
              >
                Clear question
              </button>
            </div>
          )}

          <fieldset disabled={busy} className="mt-4 min-w-0 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-semibold">
                Who is speaking?
                <input
                  ref={nameRef}
                  value={speaker}
                  onChange={(e) => setSpeaker(e.target.value)}
                  placeholder="Dadi, Papa, Mummy"
                  maxLength={60}
                  className={fieldClass}
                />
              </label>
              <label className="block text-sm font-semibold">
                Story language
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as LanguageCode | "auto")}
                  className={fieldClass}
                >
                  <option value="auto" disabled={tab === "type"}>
                    Detect from voice
                  </option>
                  {Object.entries(LANGUAGES).map(([code, l]) => (
                    <option key={code} value={code}>
                      {code === "en-IN" ? l.name : `${l.name} (${l.native})`}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-md bg-parchment p-1">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={tab === t.id}
                  disabled={isRecording}
                  onClick={() => {
                    setTab(t.id);
                    setError(null);
                  }}
                  className="rounded px-1 py-1.5 text-sm font-semibold text-muted aria-pressed:bg-paper aria-pressed:text-terracotta aria-pressed:shadow disabled:cursor-not-allowed"
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tab === "record" && (
              <div className="text-center">
                <p
                  role="timer"
                  className={`font-display text-5xl tabular-nums ${isRecording ? "text-terracotta" : "text-muted"}`}
                >
                  0:{String(recorder.secondsLeft ?? MAX_RECORD_SECONDS).padStart(2, "0")}
                </p>
                <div className="mx-auto mt-2 h-1.5 max-w-56 overflow-hidden rounded bg-line/60">
                  <div
                    className="h-full bg-terracotta transition-[width] duration-200 motion-reduce:transition-none"
                    style={{
                      width: isRecording
                        ? `${((MAX_RECORD_SECONDS - recorder.secondsLeft!) / MAX_RECORD_SECONDS) * 100}%`
                        : "0%",
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (isRecording) return recorder.stop();
                    setError(null);
                    setDone(false);
                    setRecording(null);
                    // Stay on this tab so the Stop button is visible.
                    void recorder.start().then(() => setTab("record"));
                  }}
                  className={`${primaryButton} mt-4 inline-flex items-center gap-2 rounded-full`}
                >
                  <span
                    aria-hidden
                    className={`size-3 bg-paper ${isRecording ? "animate-pulse rounded-sm motion-reduce:animate-none" : "rounded-full"}`}
                  />
                  {isRecording ? "Stop recording" : recording ? "Record again" : "Start recording"}
                </button>
                {recording && !isRecording && (
                  <audio
                    controls
                    src={recording.url}
                    onPlay={(e) => pauseAllAudio(e.currentTarget)}
                    className="mt-4 w-full"
                    aria-label="Preview of your recording"
                  />
                )}
              </div>
            )}

            {tab === "upload" && (
              <div>
                <label className="block text-sm font-semibold">
                  Audio file (.wav, .mp3, .webm; up to 30 seconds)
                  <input
                    type="file"
                    accept=".wav,.mp3,.webm,audio/wav,audio/mpeg,audio/webm"
                    onChange={(e) => void chooseFile(e.currentTarget)}
                    className={`${fieldClass} file:mr-3 file:rounded file:border-0 file:bg-amber/40 file:px-3 file:py-1 file:font-semibold`}
                  />
                </label>
                {checkingUpload && <p className="mt-2 text-sm text-muted">Checking the clip…</p>}
                {upload && (
                  <>
                    <p className="mt-2 truncate text-sm text-muted">{upload.file.name}</p>
                    <audio
                      controls
                      src={upload.url}
                      onPlay={(e) => pauseAllAudio(e.currentTarget)}
                      className="mt-1 w-full"
                      aria-label="Preview of the uploaded clip"
                    />
                  </>
                )}
              </div>
            )}

            {tab === "type" && (
              <label className="block text-sm font-semibold">
                The memory, in any language
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={6}
                  maxLength={MAX_TEXT_CHARS}
                  placeholder="बचपन में हम दिवाली पर मिट्टी के दीये बनाते थे…"
                  className={`${fieldClass} leading-relaxed`}
                />
              </label>
            )}
          </fieldset>

          <button
            type="submit"
            disabled={busy || isRecording || !!missing}
            className={`${primaryButton} mt-5 w-full text-lg`}
          >
            {busy ? "Making keepsake…" : "Make keepsake"}
          </button>
          {missing && !busy && <p className="mt-2 text-center text-sm text-muted">{missing}</p>}

          <div ref={statusRef} className="scroll-mb-4">
            {error && (
              <p role="alert" className="mt-3 border-l-4 border-terracotta bg-terracotta/10 px-3 py-2">
                {error}
              </p>
            )}

            <div aria-live="polite">
              {progress && <ProgressSteps progress={progress} />}
              {done && <p className="mt-3 font-hand text-lg text-leaf">Saved to your memory book.</p>}
            </div>
          </div>
        </form>

        {/* ---------------- Memory book ---------------- */}
        <section aria-labelledby="book-title" className="min-w-0">
          <div className="flex items-baseline justify-between gap-3 border-b-2 border-line pb-2">
            <h2 id="book-title" className="font-display text-3xl">
              Memory book
            </h2>
            {saved && (
              <p className="font-hand text-lg text-muted">
                {saved.cards.length} {saved.cards.length === 1 ? "story" : "stories"}
              </p>
            )}
          </div>

          {saved?.notice && (
            <p role="status" className="mt-3 border-l-4 border-amber bg-amber/20 px-3 py-2">
              {saved.notice}
            </p>
          )}

          {!saved ? (
            <p className="mt-6 text-muted">Opening the memory book…</p>
          ) : saved.cards.length === 0 ? (
            <p className="mt-6 max-w-prose font-hand text-xl text-muted">
              The book is empty. Pick a question, make a call, and the first story goes here.
            </p>
          ) : (
            <div className="mt-6 space-y-8">
              {saved.cards.map((card) => (
                <Keepsake key={card.id} card={card} />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

/* ================================================================== */
/* Components                                                          */
/* ================================================================== */

function ProgressSteps({ progress }: { progress: Progress }) {
  const marks: Record<StepStatus | "waiting", { symbol: string; style: string; note: string }> = {
    waiting: { symbol: "", style: "border-line", note: "Waiting" },
    active: {
      symbol: "",
      style: "border-terracotta border-t-transparent animate-spin motion-reduce:animate-none",
      note: "In progress",
    },
    done: { symbol: "✓", style: "border-leaf bg-leaf text-paper", note: "Done" },
    skipped: { symbol: "–", style: "border-line text-muted", note: "Not needed for typed text" },
    failed: { symbol: "✕", style: "border-terracotta bg-terracotta text-paper", note: "Failed" },
  };

  return (
    <ol className="mt-4 space-y-2 border-t border-line pt-4">
      {STEPS.map((step) => {
        const status = progress[step.id] ?? "waiting";
        const mark = marks[status];
        return (
          <li key={step.id} data-status={status} className="flex items-center gap-3">
            <span
              aria-hidden
              className={`grid size-6 shrink-0 place-items-center rounded-full border-2 text-xs font-bold ${mark.style}`}
            >
              {mark.symbol}
            </span>
            <span className={status === "active" ? "font-semibold" : status === "waiting" ? "text-muted" : ""}>
              {step.label}
              <span className={status === "skipped" ? "block text-sm text-muted" : "sr-only"}>
                {mark.note}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Keepsake({ card }: { card: MemoryCard }) {
  const [view, setView] = useState<"original" | "translation" | "both">("original");
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);

  const original = LANGUAGES[card.language];
  const other = LANGUAGES[card.translationLanguage] ?? LANGUAGES["en-IN"];
  const shown = card.translatedStory ? view : "original";
  const spoken =
    card.detectedLanguage && card.detectedLanguage !== card.language
      ? LANGUAGES[card.detectedLanguage as LanguageCode]
      : undefined;

  async function copy() {
    const parts = [
      card.title,
      `${card.speakerName}, ${formatDate(card.createdAt)}`,
      card.polishedStory,
      card.translatedStory,
    ];
    setCopied((await copyText(parts.filter(Boolean).join("\n\n"))) ? "yes" : "no");
    setTimeout(() => setCopied(null), 2000);
  }

  return (
    <article
      id={card.id}
      className="scroll-mt-4 border border-line bg-paper p-5 shadow-[4px_5px_0_var(--color-line)] sm:p-7"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 lang={card.language} className="break-words font-display text-2xl leading-snug sm:text-3xl">
            {card.title}
          </h3>
          <p className="mt-1 font-hand text-lg text-muted">
            Told by <span className="font-bold text-ink">{card.speakerName}</span>
            <span className="block text-base">{formatDate(card.createdAt)}</span>
          </p>
        </div>
        <p className="stamp shrink-0 rotate-3 text-center" title={`Language: ${original.name}`}>
          <span className="min-w-16 px-2 py-2">
            <span lang={card.language} className="block text-base font-bold leading-tight">
              {original.native}
            </span>
            <span className="block text-xs">{card.language}</span>
          </span>
        </p>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className={`rounded-sm px-2 py-0.5 text-sm font-semibold ${CATEGORY_STYLES[card.category] ?? CATEGORY_STYLES.Memory}`}>
          {card.category}
        </span>
        {card.sample && <span className="text-sm text-muted">Sample story</span>}
        {spoken && <span className="text-sm text-muted">Spoken in {spoken.name}</span>}
      </div>

      {card.oneLineSummary && (
        <p lang={card.language} className="mt-4 text-lg font-medium text-terracotta">
          {card.oneLineSummary}
        </p>
      )}

      {card.translatedStory && (
        <div className="mt-4 flex flex-wrap gap-1" role="group" aria-label="Story language view">
          {(
            [
              ["original", original.native],
              ["translation", other.native],
              ["both", "Side by side"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => setView(id)}
              className="border-b-2 border-transparent px-2 py-0.5 text-sm font-semibold text-muted aria-pressed:border-terracotta aria-pressed:text-ink"
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <div className={`mt-3 grid gap-5 ${shown === "both" ? "md:grid-cols-2" : ""}`}>
        {shown !== "translation" && (
          <p lang={card.language} className="max-w-prose text-lg leading-loose">
            {card.polishedStory}
          </p>
        )}
        {shown !== "original" && (
          <p
            lang={card.translationLanguage}
            className={`max-w-prose text-lg leading-relaxed ${shown === "both" ? "border-line text-muted max-md:border-t max-md:pt-4 md:border-l md:pl-5" : ""}`}
          >
            {card.translatedStory}
          </p>
        )}
      </div>

      {card.transcript && (
        <details className="mt-3 text-muted">
          <summary className="cursor-pointer text-sm font-semibold">Their exact words</summary>
          <p className="mt-1 whitespace-pre-wrap">{card.transcript}</p>
        </details>
      )}

      {card.warnings?.length > 0 && (
        <ul className="mt-3 border-l-4 border-amber bg-amber/20 px-3 py-2 text-sm">
          {card.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}

      {card.audioBase64 ? (
        <audio
          controls
          preload="metadata"
          src={`data:audio/mpeg;base64,${card.audioBase64}`}
          onPlay={(e) => pauseAllAudio(e.currentTarget)}
          className="mt-5 w-full"
          aria-label={`Narration of ${card.title}`}
        />
      ) : (
        <p className="mt-5 border border-dashed border-line px-3 py-2 text-sm text-muted">
          {card.sample
            ? "Samples have no narration. Make your own keepsake to hear one."
            : card.audioDropped
              ? "The narration didn't fit in this browser's storage."
              : "No narration was created for this story."}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {card.audioBase64 && (
          <button type="button" onClick={() => downloadMp3(card)} className={quietButton}>
            Download audio (.mp3)
          </button>
        )}
        <button type="button" onClick={() => void copy()} className={quietButton}>
          {copied === "yes" ? "Copied" : copied === "no" ? "Couldn't copy" : "Copy story"}
        </button>
        <button
          type="button"
          onClick={() => {
            if (window.confirm(`Delete "${card.title}"? This can't be undone.`)) {
              updateBook((cards) => cards.filter((c) => c.id !== card.id));
            }
          }}
          className={`${quietButton} ml-auto text-terracotta`}
        >
          Delete
        </button>
      </div>
    </article>
  );
}