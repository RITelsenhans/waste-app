"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { validatePhoto, type VisionMatch } from "../lib/local-vision";

export function LocalPhotoRecognition({ onConfirm }: { onConfirm: (match: VisionMatch) => void }) {
  const worker = useRef<Worker | null>(null);
  const generation = useRef(0);
  const previewUrl = useRef<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [match, setMatch] = useState<VisionMatch | null>(null);

  useEffect(
    () => () => {
      generation.current++;
      worker.current?.terminate();
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    },
    [],
  );

  function clear() {
    generation.current++;
    worker.current?.terminate();
    worker.current = null;
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = null;
    setPhoto(null);
    setPreview(null);
    setBusy(false);
    setMatch(null);
    setMessage("");
    if (input.current) input.current.value = "";
  }
  async function choose(file?: File) {
    clear();
    if (!file) return;
    const error = validatePhoto(file);
    if (error) {
      setMessage(error);
      return;
    }
    const current = generation.current;
    try {
      const bitmap = await createImageBitmap(file);
      if (bitmap.width * bitmap.height > 24_000_000) {
        bitmap.close();
        throw new Error("Bitte ein Foto mit höchstens 24 Megapixeln auswählen.");
      }
      const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        bitmap.close();
        throw new Error("Das Foto kann auf diesem Gerät nicht verarbeitet werden.");
      }
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (value) =>
            value ? resolve(value) : reject(new Error("Das Foto konnte nicht gelesen werden.")),
          "image/jpeg",
          0.85,
        ),
      );
      if (current !== generation.current) return;
      const url = URL.createObjectURL(blob);
      previewUrl.current = url;
      setPreview(url);
      setPhoto(blob);
      setMessage("Foto bereit. Es bleibt auf diesem Gerät.");
    } catch (cause) {
      if (current === generation.current)
        setMessage(cause instanceof Error ? cause.message : "Bitte ein anderes Foto versuchen.");
    }
  }
  function analyse() {
    if (!photo || busy) return;
    setBusy(true);
    setMatch(null);
    setMessage("Erkennungsmodell wird vorbereitet …");
    try {
      if (!worker.current) {
        const activeWorker = new Worker(new URL("../lib/vision-worker.ts", import.meta.url), {
          type: "module",
        });
        activeWorker.addEventListener(
          "message",
          (event: MessageEvent<{ kind: string; text?: string; match?: VisionMatch | null }>) => {
            if (worker.current !== activeWorker) return;
            if (event.data.kind === "progress")
              setMessage(event.data.text ?? "Foto wird ausgewertet …");
            else {
              setBusy(false);
              setMatch(event.data.match ?? null);
              setMessage(
                event.data.kind === "error"
                  ? event.data.text!
                  : event.data.match
                    ? "Vorschlag – bitte Gegenstand und Material prüfen."
                    : "Nicht eindeutig erkannt. Bitte einen einzelnen Gegenstand vor ruhigem Hintergrund fotografieren oder im Abfall-ABC suchen.",
              );
            }
          },
        );
        activeWorker.addEventListener("error", () => {
          if (worker.current !== activeWorker) return;
          setBusy(false);
          setMessage(
            "Die lokale Erkennung ist auf diesem Gerät gerade nicht verfügbar. Bitte das Abfall-ABC verwenden.",
          );
          activeWorker.terminate();
          worker.current = null;
        });
        worker.current = activeWorker;
      }
      worker.current.postMessage({ image: photo });
    } catch {
      setBusy(false);
      setMessage("Die lokale Fotoerkennung wird von diesem Browser nicht unterstützt.");
    }
  }
  return (
    <section className="local-photo" aria-labelledby="local-photo-title">
      <h3 id="local-photo-title">Eigenes Foto prüfen</h3>
      <p>
        JPEG, PNG oder WebP · bis 8 MB. Das Foto bleibt lokal. Beim ersten Prüfen werden etwa 180 MB
        Modelldaten geladen und im Browser zwischengespeichert.
      </p>
      <label>
        Foto auswählen
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => void choose(event.target.files?.[0])}
        />
      </label>
      {preview && (
        <Image
          src={preview}
          alt="Ausgewählter Gegenstand für die lokale Fotoerkennung"
          width={1024}
          height={768}
          unoptimized
        />
      )}
      <div className="local-photo-actions">
        <button disabled={!photo || busy} type="button" onClick={analyse}>
          {busy ? "Erkennung läuft …" : "Foto lokal erkennen"}
        </button>
        {photo && (
          <button className="secondary-button" type="button" onClick={clear}>
            {busy ? "Abbrechen und Foto entfernen" : "Foto entfernen"}
          </button>
        )}
      </div>
      <p role="status">{message}</p>
      {match && (
        <div className="local-photo-result">
          <strong>{match.label}</strong>
          <p>Ein Foto zeigt nicht sicher Inhalt, Schadstoffe oder Materialzusammensetzung.</p>
          <button type="button" onClick={() => onConfirm(match)}>
            Passt – Entsorgungsweg anzeigen
          </button>
        </div>
      )}
    </section>
  );
}
