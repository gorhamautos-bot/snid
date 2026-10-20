import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, LoaderCircle, Search } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { extractIdentificationCandidates, type ScanIdentificationType } from "@/lib/identification-scan";

export function IdentificationScanDialog({ onClose, onSearch, mode = "search" }: { onClose: () => void; onSearch: (type: ScanIdentificationType, number: string) => void; mode?: "search" | "fill" }) {
  const [type, setType] = useState<ScanIdentificationType>("national_id");
  const [number, setNumber] = useState("");
  const [candidates, setCandidates] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [camera, setCamera] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const worker = useRef<{ terminate: () => Promise<unknown> } | null>(null);
  const alive = useRef(true);
  const stopCamera = () => { stream.current?.getTracks().forEach((track) => track.stop()); stream.current = null; setCamera(false); };
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; stream.current?.getTracks().forEach((track) => track.stop()); void worker.current?.terminate(); };
  }, []);
  useEffect(() => { if (camera && video.current) video.current.srcObject = stream.current; }, [camera]);

  async function recognize(image: File | Blob) {
    stopCamera();
    setBusy(true); setError(""); setNumber(""); setCandidates([]); setProgress(0);
    try {
      const { createWorker } = await import("tesseract.js");
      if (!alive.current) return;
      const reader = await createWorker("eng", 1, { logger: (event) => {
        if (alive.current && event.status === "recognizing text") setProgress(Math.round(event.progress * 100));
      } });
      worker.current = reader;
      if (!alive.current) { await reader.terminate(); return; }
      const { data } = await reader.recognize(image);
      if (alive.current) {
        const values = extractIdentificationCandidates(data.text);
        setCandidates(values); setNumber(values[0] ?? "");
        if (!values.length) setError("No identification number found. Try a clearer photo or enter the number below.");
      }
    } catch {
      if (alive.current) setError("Could not read this photo. Try again or enter the number below.");
    } finally {
      await worker.current?.terminate().catch(() => undefined); worker.current = null;
      if (alive.current) setBusy(false);
    }
  }

  async function startCamera() {
    setError("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("unavailable");
      const next = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      if (!alive.current) { next.getTracks().forEach((track) => track.stop()); return; }
      stream.current = next; setCamera(true);
    } catch { setError("Camera unavailable or permission denied. Choose a photo or enter the number below."); }
  }

  function capture() {
    const source = video.current;
    if (!source?.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = source.videoWidth; canvas.height = source.videoHeight;
    canvas.getContext("2d")?.drawImage(source, 0, 0);
    canvas.toBlob((blob) => { if (blob && alive.current) void recognize(blob); }, "image/jpeg", 0.95);
  }

  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto rounded-lg">
      <DialogHeader><DialogTitle>Scan identification</DialogTitle><DialogDescription>Driver License / ID Number (NIRA)</DialogDescription></DialogHeader>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Identification type">
        <Button variant={type === "national_id" ? "default" : "outline"} disabled={busy} onClick={() => setType("national_id")}>ID Number (NIRA)</Button>
        <Button variant={type === "driver_license_number" ? "default" : "outline"} disabled={busy} onClick={() => setType("driver_license_number")}>Driver License</Button>
      </div>
      {camera && <div className="space-y-3"><video ref={video} autoPlay playsInline muted aria-label="Identification camera" className="aspect-[4/3] w-full rounded-md bg-muted object-cover" /><div className="flex gap-2"><Button onClick={capture}><Camera className="size-4" />Capture</Button><Button variant="outline" onClick={stopCamera}>Cancel camera</Button></div></div>}
      {!camera && <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={startCamera} disabled={busy}><Camera className="size-4" />Use camera</Button><Button variant="outline" onClick={() => fileInput.current?.click()} disabled={busy}><ImagePlus className="size-4" />Choose photo</Button></div>}
      <input ref={fileInput} type="file" accept="image/*" aria-label="Identification photo" className="sr-only" onChange={(event) => {
        const file = event.target.files?.[0]; event.target.value = "";
        if (!file) return;
        if (!file.type.startsWith("image/")) { setError("Choose an image file."); return; }
        if (file.size > 20 * 1024 * 1024) { setError("Choose a photo smaller than 20 MB."); return; }
        void recognize(file);
      }} />
      {busy && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />Reading identification… {progress}%</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {candidates.length > 1 && <div className="space-y-1"><label htmlFor="scanned-candidates" className="text-sm font-medium">Detected numbers</label><select id="scanned-candidates" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={candidates.includes(number) ? number : ""} onChange={(event) => setNumber(event.target.value)}><option value="" disabled>Choose number</option>{candidates.map((value) => <option key={value} value={value}>{value}</option>)}</select></div>}
      <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); if (number.trim() && !busy) onSearch(type, number.trim()); }}>
        <div className="space-y-1"><label htmlFor="scanned-identification-number" className="text-sm font-medium">{type === "national_id" ? "ID Number (NIRA)" : "Driver License Number"}</label><Input id="scanned-identification-number" value={number} onChange={(event) => setNumber(event.target.value)} disabled={busy} autoComplete="off" /></div>
        <Button type="submit" className="w-full" disabled={busy || !number.trim()}><Search className="size-4" />{mode === "fill" ? "Use this number" : "Search people and cases"}</Button>
      </form>
    </DialogContent>
  </Dialog>;
}