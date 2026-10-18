import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Image as ImageIcon } from "lucide-react";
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
  const [open, setOpen] = useState(false);
  const name = file?.name ?? saved?.file_name ?? "";
  const content = <>
    <ImageIcon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    <span className="min-w-0 break-all text-sm">{name}</span>
  </>;
  return <div className="min-w-0">
    <Button variant="ghost" className="flex h-auto w-full items-start justify-start gap-2 px-2 py-2 text-left" onClick={() => setOpen(true)} aria-label={`View ${name}`}>{content}</Button>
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