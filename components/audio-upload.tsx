"use client"

import { useState, useRef, useEffect } from "react"
import { Mic, Square, Upload, FileAudio, Loader2, Check } from "lucide-react"
import { toast } from "sonner"
import { createUploadUrl, finalizeRecording } from "@/app/(app)/actions"
import { createClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"

interface AudioUploadProps {
  status: "pending" | "complete" | "missed"
  signedUrl: string | null
}

export function AudioUpload({ status, signedUrl }: AudioUploadProps) {
  const router = useRouter()
  const [mode, setMode] = useState<
    "idle" | "recording" | "preview" | "uploading"
  >("idle")
  const [recordingTime, setRecordingTime] = useState(0)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null)
  const [audioDuration, setAudioDuration] = useState(0)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
      if (streamRef.current)
        streamRef.current.getTracks().forEach((t) => t.stop())
    }
  }, [])

  // Cleanup preview URL separately to avoid re-running the main cleanup
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  // ── Already complete — show playback ──
  if (status === "complete") {
    return (
      <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5">
        <div className="mb-3 flex items-center gap-2">
          <Check className="h-4 w-4 text-emerald-500" />
          <span className="text-sm font-medium text-emerald-500">
            Practice recorded!
          </span>
        </div>
        {signedUrl && (
          <audio
            controls
            src={signedUrl}
            className="w-full"
            controlsList="nodownload"
          />
        )}
      </div>
    )
  }

  // ── Missed — show info ──
  if (status === "missed") {
    return (
      <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-5">
        <p className="text-sm text-red-400">
          This day was marked as missed. The daily stake has been forfeited.
        </p>
      </div>
    )
  }

  // ── Helpers ──

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m}:${s.toString().padStart(2, "0")}`
  }

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 44100,
        },
      })
      streamRef.current = stream

      // Pick the best supported codec
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "audio/webm"

      const mediaRecorder = new MediaRecorder(stream, { mimeType })
      mediaRecorderRef.current = mediaRecorder
      chunksRef.current = []

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType })
        setAudioBlob(blob)

        const url = URL.createObjectURL(blob)
        setPreviewUrl(url)

        // Resolve actual duration (Chrome workaround for Infinity)
        const audio = new Audio()
        audio.preload = "metadata"
        audio.src = url
        audio.addEventListener(
          "loadedmetadata",
          () => {
            if (audio.duration === Infinity || isNaN(audio.duration)) {
              audio.currentTime = 1e101
              audio.addEventListener(
                "timeupdate",
                function onTimeUpdate() {
                  audio.removeEventListener("timeupdate", onTimeUpdate)
                  setAudioDuration(Math.floor(audio.duration))
                  audio.currentTime = 0
                },
                { once: true }
              )
            } else {
              setAudioDuration(Math.floor(audio.duration))
            }
          },
          { once: true }
        )

        setMode("preview")
        stream.getTracks().forEach((t) => t.stop())
        streamRef.current = null
      }

      mediaRecorder.start(1000)
      setMode("recording")
      setRecordingTime(0)

      timerRef.current = setInterval(() => {
        setRecordingTime((t) => t + 1)
      }, 1000)
    } catch {
      toast.error("Could not access microphone. Check browser permissions.")
    }
  }

  const stopRecording = () => {
    mediaRecorderRef.current?.stop()
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const url = URL.createObjectURL(file)
    const audio = new Audio()
    audio.preload = "metadata"
    audio.src = url

    audio.addEventListener(
      "loadedmetadata",
      () => {
        const dur = Math.floor(audio.duration)
        if (dur < 60) {
          toast.error(
            `Recording is ${dur}s — must be at least 1 minute.`
          )
          URL.revokeObjectURL(url)
          return
        }
        setAudioBlob(file)
        setAudioDuration(dur)
        setPreviewUrl(url)
        setMode("preview")
      },
      { once: true }
    )

    audio.addEventListener(
      "error",
      () => {
        toast.error("Could not read this audio file. Try a different format.")
        URL.revokeObjectURL(url)
      },
      { once: true }
    )
  }

  const handleUpload = async () => {
    if (!audioBlob) return
    if (audioDuration < 60) {
      toast.error("Recording must be at least 1 minute.")
      return
    }

    setMode("uploading")

    try {
      // Step 1: Get a one-time signed upload URL from the server
      const ext = audioBlob.type.includes("webm")
        ? "webm"
        : audioBlob.type.includes("mp4") || audioBlob.type.includes("m4a")
          ? "m4a"
          : "mp3"

      const urlResult = await createUploadUrl(ext)
      if ("error" in urlResult) {
        toast.error(urlResult.error ?? "Failed to prepare upload")
        setMode("preview")
        return
      }

      // Step 2: Upload blob directly from browser → Supabase Storage
      //         (bypasses Next.js server entirely — no body size limit)
      const supabase = createClient()
      const { error: storageError } = await supabase.storage
        .from("recordings")
        .uploadToSignedUrl(urlResult.path, urlResult.token, audioBlob, {
          contentType: audioBlob.type,
        })

      if (storageError) {
        toast.error(`Storage upload failed: ${storageError.message}`)
        setMode("preview")
        return
      }

      // Step 3: Finalize DB update via server action (tiny string payload)
      const result = await finalizeRecording(urlResult.path, audioDuration)

      if (result.error) {
        toast.error(`DB update failed: ${result.error}`)
        setMode("preview")
      } else {
        toast.success("Practice recorded! 🎵")
        router.refresh()
      }
    } catch {
      toast.error("Upload failed. Please try again.")
      setMode("preview")
    }
  }

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setMode("idle")
    setAudioBlob(null)
    setAudioDuration(0)
    setPreviewUrl(null)
    setRecordingTime(0)
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  // ── IDLE — show record / upload options ──
  if (mode === "idle") {
    return (
      <div className="space-y-3">
        <button
          id="record-button"
          onClick={startRecording}
          className="group flex w-full items-center gap-4 rounded-2xl border border-border/50 bg-card p-5 text-left transition-all active:scale-[0.98]"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-red-500/10 transition-colors group-hover:bg-red-500/20 group-active:bg-red-500/20">
            <Mic className="h-6 w-6 text-red-500" />
          </div>
          <div>
            <p className="font-medium">Record practice</p>
            <p className="text-sm text-muted-foreground">
              Use your microphone to record
            </p>
          </div>
        </button>

        <button
          id="upload-button"
          onClick={() => fileInputRef.current?.click()}
          className="group flex w-full items-center gap-4 rounded-2xl border border-border/50 bg-card p-5 text-left transition-all active:scale-[0.98]"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 transition-colors group-hover:bg-primary/20 group-active:bg-primary/20">
            <Upload className="h-6 w-6 text-primary" />
          </div>
          <div>
            <p className="font-medium">Upload recording</p>
            <p className="text-sm text-muted-foreground">
              MP3, WAV, M4A, WebM, OGG · min 1 min
            </p>
          </div>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          onChange={handleFileSelect}
          className="hidden"
        />
      </div>
    )
  }

  // ── RECORDING — live recording with timer ──
  if (mode === "recording") {
    const isMinimumMet = recordingTime >= 60
    return (
      <div className="flex flex-col items-center gap-6 rounded-2xl border border-red-500/20 bg-red-500/5 p-8">
        {/* Animated pulse ring */}
        <div className="relative flex items-center justify-center">
          <div className="absolute h-20 w-20 animate-ping rounded-full bg-red-500/20" />
          <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-red-500/10">
            <div className="h-4 w-4 rounded-full bg-red-500" />
          </div>
        </div>

        {/* Timer */}
        <div className="text-center">
          <p className="font-mono text-3xl font-bold tabular-nums">
            {formatTime(recordingTime)}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {isMinimumMet ? (
              <span className="text-emerald-500">✓ Minimum reached</span>
            ) : (
              `${60 - recordingTime}s until minimum`
            )}
          </p>
        </div>

        {/* Stop button — 56px touch target */}
        <button
          id="stop-recording-button"
          onClick={stopRecording}
          disabled={!isMinimumMet}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-red-500 text-white shadow-lg transition-all hover:bg-red-600 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
          title={
            isMinimumMet ? "Stop recording" : "Record at least 1 minute"
          }
        >
          <Square className="h-5 w-5" fill="currentColor" />
        </button>

        {!isMinimumMet && (
          <p className="text-xs text-muted-foreground">
            Keep going — minimum 1 minute required
          </p>
        )}
      </div>
    )
  }

  // ── PREVIEW — review before uploading ──
  if (mode === "preview") {
    return (
      <div className="space-y-4 rounded-2xl border border-border/50 bg-card p-5">
        <div className="flex items-center gap-3">
          <FileAudio className="h-5 w-5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-medium">Recording ready</p>
            <p className="text-muted-foreground">
              Duration: {formatTime(audioDuration)}
              {audioDuration < 60 && (
                <span className="ml-2 text-red-500">
                  (too short — need ≥1 min)
                </span>
              )}
            </p>
          </div>
        </div>

        {previewUrl && <audio controls src={previewUrl} className="w-full" />}

        {/* Action buttons — large touch targets */}
        <div className="flex gap-3">
          <button
            onClick={reset}
            className="h-12 flex-1 rounded-xl border border-border text-sm font-medium transition-colors hover:bg-muted active:scale-[0.98]"
          >
            Discard
          </button>
          <button
            id="submit-upload-button"
            onClick={handleUpload}
            disabled={audioDuration < 60}
            className="h-12 flex-1 rounded-xl bg-primary text-sm font-medium text-primary-foreground transition-all hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Upload
          </button>
        </div>
      </div>
    )
  }

  // ── UPLOADING — spinner ──
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-border/50 bg-card p-8">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      <p className="text-sm font-medium">Uploading your practice…</p>
    </div>
  )
}
