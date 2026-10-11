import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { wantedClass, wantedLabel } from "@/lib/wanted";

export function PersonPhoto({
  path,
  name,
  size = "md",
  wantedLevel,
  previewSrc,
}: {
  path: string | null;
  name: string;
  size?: "sm" | "md";
  wantedLevel?: number | null;
  previewSrc?: string | null;
}) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!path) {
      setUrl(null);
      return;
    }
    supabase.storage
      .from("person-files")
      .createSignedUrl(path, 3600)
      .then(({ data }) => {
        if (active && data?.signedUrl) setUrl(data.signedUrl);
      });
    return () => {
      active = false;
    };
  }, [path]);

  const cls = `wanted-photo ${wantedClass(wantedLevel)} ${size === "sm"
      ? "h-9 w-9 rounded-full text-xs"
      : "h-16 w-16 rounded-2xl text-xl"}`;
  const displayUrl = previewSrc || url;

  if (path && !displayUrl) {
    return (
      <span
        title={wantedLabel(wantedLevel)}
        className={`flex shrink-0 items-center justify-center bg-secondary text-muted-foreground ${cls}`}
      >
        …
      </span>
    );
  }
  if (displayUrl) {
    return (
      <img
        src={displayUrl}
        title={wantedLabel(wantedLevel)}
        alt={`${name} photo`}
        className={`shrink-0 object-cover ${cls}`}
      />
    );
  }
  return (
    <span
      title={wantedLabel(wantedLevel)}
      className={`flex shrink-0 items-center justify-center bg-secondary font-bold text-secondary-foreground ${cls}`}
    >
      {name.slice(0, 2).toUpperCase()}
    </span>
  );
}
