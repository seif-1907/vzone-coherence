"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

const MAX_BYTES = 10 * 1024 * 1024;

/** An image link field with an upload button. The picture is stored in the public "covers" bucket and its address is filled in. */
export default function ImageField({ name, defaultValue = "", placeholder = "Image link (or upload one)" }: { name: string; defaultValue?: string; placeholder?: string }) {
  const [value, setValue] = useState(defaultValue);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return setErr("Choose an image file (JPG, PNG or WebP).");
    if (file.size > MAX_BYTES) return setErr("Images must be 10 MB or smaller.");
    setBusy(true); setErr(null);
    const supabase = createClient();
    const path = `${crypto.randomUUID()}-${file.name.replace(/[^\w.\-]+/g, "_")}`;
    const { error } = await supabase.storage.from("covers").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
    if (error) setErr(error.message);
    else setValue(supabase.storage.from("covers").getPublicUrl(path).data.publicUrl);
    setBusy(false);
    e.target.value = "";
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        {value && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="h-12 w-20 rounded object-cover" />
        )}
        <label className="btn-outline cursor-pointer px-4 py-2 text-xs">
          {busy ? "Uploading…" : value ? "Replace picture" : "Upload picture"}
          <input type="file" accept="image/*" onChange={pick} disabled={busy} className="hidden" />
        </label>
        {value && <button type="button" onClick={() => setValue("")} className="text-xs text-muted underline">Remove</button>}
      </div>
      <input name={name} value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} className="input" />
      {err && <p className="text-xs text-red-700">{err}</p>}
    </div>
  );
}
