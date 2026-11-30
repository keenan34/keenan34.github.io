import { createClient } from "@supabase/supabase-js";

// The anon key is meant to be public; row level security in supabase/schema.sql guards the data.
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);
