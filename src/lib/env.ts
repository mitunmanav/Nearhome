/** Public values. Next.js inlines these, so each must be written out in full. */
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const supabaseIsSet = Boolean(supabaseUrl && supabaseKey);
