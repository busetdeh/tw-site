"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, QrCode, X } from "lucide-react";

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}

interface EventQrScannerProps {
  onScanCode: (code: string) => void;
}

export function EventQrScanner({ onScanCode }: EventQrScannerProps) {
  const [open, setOpen] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScannedRef = useRef<string>("");

  const stopCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }

    let cancelled = false;

    const startScanner = async () => {
      setCameraError(null);
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setCameraError("Browser tidak mendukung akses kamera. Gunakan input manual di bawah.");
        return;
      }

      const DetectorCtor = (
        window as unknown as {
          BarcodeDetector?: new (opts: {
            formats: string[];
          }) => BarcodeDetectorLike;
        }
      ).BarcodeDetector;

      if (!DetectorCtor) {
        setSupported(false);
        setCameraError(
          "Kamera scanner otomatis belum didukung di browser ini. Gunakan Chrome/Android atau input manual kode QR di bawah."
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        if (cancelled) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const detector = new DetectorCtor({ formats: ["qr_code"] });
        const tick = async () => {
          if (cancelled || !videoRef.current) return;
          try {
            const results = await detector.detect(videoRef.current);
            if (results.length > 0) {
              const raw = results[0].rawValue.trim();
              if (raw && raw !== lastScannedRef.current) {
                lastScannedRef.current = raw;
                onScanCode(raw);
                setTimeout(() => {
                  lastScannedRef.current = "";
                }, 2500);
              }
            }
          } catch {
            // Ignore frame errors
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch (err) {
        setCameraError(
          err instanceof Error
            ? `Akses kamera gagal: ${err.message}`
            : "Tidak dapat membuka kamera."
        );
      }
    };

    startScanner();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, onScanCode]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = manualCode.trim();
    if (!code) return;
    onScanCode(code);
    setManualCode("");
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors"
        >
          {open ? <X className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5" />}
          {open ? "Tutup Scanner QR" : "Scan QR Check-In"}
        </button>

        <form onSubmit={handleManualSubmit} className="flex items-center gap-2">
          <div className="relative">
            <QrCode className="w-3.5 h-3.5 text-on-surface-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Input / paste TW-EVT-..."
              className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-xs text-on-surface pl-8 pr-3 py-1.5 w-48 sm:w-56"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-1.5 rounded bg-surface-deep border border-outline-strong hover:border-secondary text-xs font-semibold uppercase text-on-surface cursor-pointer"
          >
            Check-In
          </button>
        </form>
      </div>

      {open && (
        <div className="rounded-md bg-surface-deep border border-primary/50 p-4 flex flex-col gap-3 max-w-md">
          {supported && !cameraError && (
            <div className="relative aspect-square sm:aspect-video rounded overflow-hidden bg-black border border-outline">
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="w-40 h-40 border-2 border-primary rounded-md shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
              </div>
              <span className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-sm bg-black/80 text-[10px] font-semibold uppercase tracking-wider text-white">
                Arahkan kamera ke QR peserta
              </span>
            </div>
          )}
          {cameraError && (
            <p className="text-xs text-amber-300 leading-5">{cameraError}</p>
          )}
        </div>
      )}
    </div>
  );
}
