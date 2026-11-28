import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import KV from 'expo-sqlite/kv-store';

/**
 * OPTIONAL cloud backup. The app is offline-first: SQLite on the phone is the source of truth,
 * and Supabase only stores a full snapshot that the owner pushes/pulls by hand.
 */
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const cloudConfigured = Boolean(url && anon);

let client: SupabaseClient | null = null;
function sb(): SupabaseClient {
  if (!url || !anon) throw new Error('Supabase is not configured');
  client ??= createClient(url, anon, {
    auth: {
      storage: {
        getItem: (k) => KV.getItemAsync(k),
        setItem: async (k, v) => { await KV.setItemAsync(k, v); },
        removeItem: async (k) => { await KV.removeItemAsync(k); },
      },
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
  return client;
}

export async function currentEmail(): Promise<string | null> {
  if (!cloudConfigured) return null;
  const { data } = await sb().auth.getSession();
  return data.session?.user.email ?? null;
}

export async function signIn(email: string, password: string) {
  const { error } = await sb().auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(error.message);
}

export async function signUp(email: string, password: string) {
  const { data, error } = await sb().auth.signUp({ email: email.trim(), password });
  if (error) throw new Error(error.message);
  return { needsConfirmation: !data.session };
}

export async function signOut() {
  await sb().auth.signOut();
}

export async function pushBackup(json: string): Promise<string> {
  const { data } = await sb().auth.getSession();
  const user = data.session?.user;
  if (!user) throw new Error('Not signed in');
  const updated_at = new Date().toISOString();
  const { error } = await sb().from('granola_backups').upsert({ user_id: user.id, payload: JSON.parse(json), updated_at });
  if (error) throw new Error(error.message);
  return updated_at;
}

export async function pullBackup(): Promise<string | null> {
  const { data: s } = await sb().auth.getSession();
  if (!s.session) throw new Error('Not signed in');
  const { data, error } = await sb().from('granola_backups').select('payload').maybeSingle();
  if (error) throw new Error(error.message);
  return data ? JSON.stringify(data.payload) : null;
}
