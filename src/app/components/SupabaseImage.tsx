import React, { useEffect, useState } from "react";
import { resolveStoredFile } from "../services/userStorage";

export function SupabaseImage({ src, onError, ...props }: React.ImgHTMLAttributes<HTMLImageElement>) {
  const [source, setSource] = useState(src);
  const [error, setError] = useState(false);
  const [retried, setRetried] = useState(false);
  useEffect(() => { setSource(src); setError(false); setRetried(false); }, [src]);
  if (error) return <span role="alert" className="text-sm text-red-700">Imagem indisponível no Supabase Storage.</span>;
  return <img {...props} src={source} onError={(event) => {
    onError?.(event);
    if (retried || typeof source !== "string") { setError(true); return; }
    setRetried(true);
    void resolveStoredFile(source).then(setSource).catch(() => { setError(true); });
  }} />;
}
