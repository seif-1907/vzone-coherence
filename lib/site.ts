import { createClient } from "@/lib/supabase/server";

export const DEFAULT_FILM_CAPTION = "“COME BACK to myself”\nVilma / True Story / 2026\nA V-Zone Coherence Film";

/** Reads the small key/value settings table. Returns {} if the table does not exist yet. */
export async function getSettings(keys: string[]): Promise<Record<string, string>> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("site_settings").select("key,value").in("key", keys);
    return Object.fromEntries((data ?? []).map((r: { key: string; value: string }) => [r.key, r.value]));
  } catch {
    return {};
  }
}
