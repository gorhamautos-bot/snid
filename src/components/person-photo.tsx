import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export function PersonPhoto({
  path,
  name,
  size = "md",
}: {
  path: string | null;
  name: string;
  size?: "sm" | "md";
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

  const cls =
    size === "sm"
      ? "h-9 w-9 rounded-full text-xs"
      : "h-16 w-16 rounded-2xl text-xl";

  if (path && !url) {
    return (
      <span
        className={`flex shrink-0 items-center justify-center bg-secondary text-muted-foreground ${cls}`}
      >
        …
      </span>
    );
  }
  if (url) {
    return (
      <img
        src={url}
        alt={`${name} photo`}
        className={`shrink-0 object-cover ${cls}`}
      />
    );
  }
  return (
    <span
      className={`flex shrink-0 items-center justify-center bg-secondary font-bold text-secondary-foreground ${cls}`}
    >
      {name.slice(0, 2).toUpperCase()}
    </span>
  );
}
