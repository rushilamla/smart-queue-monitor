import { createClient } from "@supabase/supabase-js";
import type { Report } from "./reports";
export const client = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      storageKey: "queueiq.auth.v1",
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "pkce",
    },
  },
);
const bucket = client.storage.from("queueiq-reports");
const path = (uid: string, id: string) => uid + "/" + id + ".csv";
export async function list(uid: string) {
  const { data, error } = await client
    .from("queueiq_reports")
    .select("id,title,created_at,source,summary")
    .eq("owner_id", uid)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as unknown as Report[];
}
export async function save(uid: string, item: Report) {
  const { id, title, source, summary, csv } = item;
  const location = path(uid, id);
  const up = await bucket.upload(
    location,
    new Blob([csv], { type: "text/csv" }),
    { contentType: "text/csv", upsert: false },
  );
  if (up.error) throw up.error;
  const { error } = await client
    .from("queueiq_reports")
    .insert({ id, title, source, summary });
  if (error) {
    await bucket.remove([location]);
    throw error;
  }
}
export async function download(uid: string, id: string) {
  const r = await bucket.download(path(uid, id));
  if (r.error) throw r.error;
  return r.data;
}
export async function remove(uid: string, id: string) {
  const result = await bucket.remove([path(uid, id)]);
  if (result.error) throw result.error;
  const { error } = await client
    .from("queueiq_reports")
    .delete()
    .eq("id", id)
    .eq("owner_id", uid);
  if (error) throw error;
}
