import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button, Modal } from "@/components/ui-bits";

export function FileViewer({ path, name, mimeType, file, onClose }: {
  path?: string | undefined; name: string; mimeType?: string | null | undefined; file?: File | undefined; onClose: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    setUrl(null); setError(false);
    if (file) {
      const local = URL.createObjectURL(file);
      setUrl(local);
      return () => URL.revokeObjectURL(local);
    }
    if (path) supabase.storage.from("person-files").createSignedUrl(path, 600)
      .then(({ data, error: failure }) => {
        if (active) { setUrl(data?.signedUrl ?? null); setError(Boolean(failure || !data?.signedUrl)); }
      });
    return () => { active = false; };
  }, [path, file]);
  const type = file?.type ?? mimeType ?? "";
  const image = type.startsWith("image/") || /\.(png|jpe?g|webp|gif|avif)$/i.test(name);
  const pdf = type === "application/pdf" || /\.pdf$/i.test(name);
  return <Modal open title={name} onClose={onClose}>
    {error ? <p className="text-sm text-destructive">Could not open this file. Please try again.</p>
      : !url ? <p className="text-sm text-muted-foreground">Loading…</p>
      : <>
        {image ? <img src={url} alt={name} className="max-h-[60vh] w-full object-contain" />
          : pdf ? <iframe src={url} title={name} className="h-[60vh] w-full border-0" />
          : <p className="text-sm text-muted-foreground">Preview unavailable for this file type.</p>}
        <a href={url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-sm font-medium text-primary hover:underline">Open original file</a>
      </>}
    <div className="mt-4"><Button variant="outline" onClick={onClose}>Close preview</Button></div>
  </Modal>;
}