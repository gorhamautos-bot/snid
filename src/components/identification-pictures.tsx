import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui-bits";
import { FileViewer } from "@/components/file-viewer";
import { IdentificationExpiry } from "@/components/identification-expiry";
import { searchIdentificationDocuments, type IdentificationSearchProfile } from "@/lib/identification-search";

export type SavedIdentificationPicture = {
  id: string;
  file_name: string;
  document_type: string | null;
  file_path: string;
  mime_type: string | null;
  replaced_at?: string | null;
  expiry_date?: string | null;
  document_date?: string | null;
  person_id?: string | null;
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
    {saved && <div className="mt-1 space-y-1 text-xs text-muted-foreground">
      <p>Issued: {saved.document_date || "Not recorded"}</p>
      <p>Expiry: {saved.expiry_date || "Not recorded"}</p>
      <IdentificationExpiry date={saved.expiry_date} upcoming={!saved.replaced_at} />
      {saved.replaced_at && <p>Replaced: {new Date(saved.replaced_at).toLocaleDateString()}</p>}
    </div>}
    {open && <FileViewer path={saved?.file_path} name={name} mimeType={saved?.mime_type} file={file} onClose={() => setOpen(false)} />}
  </div>;
}

export function IdentificationPictures({ files, savedFiles, documentType, profile }: { files: File[]; savedFiles: SavedIdentificationPicture[]; documentType: string; profile: IdentificationSearchProfile }) {
  const [search, setSearch] = useState("");
  const scopedFiles = savedFiles.filter((file) => file.document_type === documentType && (!file.person_id || file.person_id === profile.id));
  const current = scopedFiles.filter((file) => !file.replaced_at);
  const old = scopedFiles.filter((file) => file.replaced_at);
  const label = (documentType ?? savedFiles[0]?.document_type) === "Driver's license" ? "Driver License" : "NIRA";
  const shown = searchIdentificationDocuments(old, search, profile, { historyOnly: true, documentType });
  return <div className="mt-3 space-y-4">
    <div>
      <h3 className="text-sm font-semibold">Current image</h3>
      <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {current.map((saved) => <Picture key={saved.id} saved={saved} />)}
        {files.map((file, index) => <Picture key={`${file.name}-${index}`} file={file} />)}
      </div>
    </div>
    <section className="border-t border-border pt-3">
      <h3 className="text-sm font-semibold">Old {label} images ({old.length})</h3>
      <input type="search" aria-label={`Search old ${label} images`} placeholder={`${label === "NIRA" ? "ID Number (NIRA)" : "Driver License"}, number, file or date…`} className="field-input mt-3" value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">{shown.map((saved) => <Picture key={saved.id} saved={saved} />)}</div>
      {search.trim() && shown.length === 0 && <p className="mt-2 text-sm text-muted-foreground">No matching old images.</p>}
    </section>
  </div>;
}