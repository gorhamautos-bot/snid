import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui-bits";
import { FileViewer } from "@/components/file-viewer";

export type SavedIdentificationPicture = {
  id: string;
  file_name: string;
  document_type: string | null;
  file_path: string;
  mime_type: string | null;
};

function Picture({ file, saved }: { file?: File; saved?: SavedIdentificationPicture }) {
  const [url, setUrl] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let active = true;
    setUrl(null);
    if (file) {
      const localUrl = URL.createObjectURL(file);
      setUrl(localUrl);
      return () => URL.revokeObjectURL(localUrl);
    }
    if (saved) {
      supabase.storage.from("person-files").createSignedUrl(saved.file_path, 600)
        .then(({ data }) => { if (active) setUrl(data?.signedUrl ?? null); });
    }
    return () => { active = false; };
  }, [file, saved]);
  const name = file?.name ?? saved?.file_name ?? "";
  const isImage = (file?.type ?? saved?.mime_type)?.startsWith("image/");
  const content = <>
    {isImage && url && <img src={url} alt={name} className="h-36 w-full rounded-md border border-border bg-muted object-contain" />}
    <span className="mt-1 block break-all text-xs text-muted-foreground">{name}</span>
  </>;
  return <div className="min-w-0">
    <Button variant="ghost" className="block h-auto w-full p-0 text-left" onClick={() => setOpen(true)} aria-label={`View ${name}`}>{content}</Button>
    {saved && <Link to="/documents/$id" params={{ id: saved.id }} className="text-xs text-primary hover:underline">Details</Link>}
    {open && <FileViewer path={saved?.file_path} name={name} mimeType={saved?.mime_type} file={file} onClose={() => setOpen(false)} />}
  </div>;
}

export function IdentificationPictures({ files, savedFiles }: { files: File[]; savedFiles: SavedIdentificationPicture[] }) {
  return <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
    {savedFiles.map((saved) => <Picture key={saved.id} saved={saved} />)}
    {files.map((file, index) => <Picture key={`${file.name}-${index}`} file={file} />)}
  </div>;
}