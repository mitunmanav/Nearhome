/** The two things needed from a Supabase bucket. Tests bring their own. */
export type Files = {
  upload(path: string, file: Blob, options: { contentType: string; cacheControl: string }): Promise<{ error: Error | null }>;
  info(path: string): Promise<{ data: { size?: number } | null }>;
};

const oneYear = "31536000";

/**
 * Sends one file, and can safely be called again. An earlier try may have arrived although its
 * answer got lost. Supabase then says "already exists", or "not allowed" if a rule has closed in
 * between, so the words of the error prove nothing. What counts is that a file of exactly this
 * size is there now.
 */
export async function sendFile(files: Files, path: string, file: Blob, contentType: string): Promise<void> {
  const { error } = await files.upload(path, file, { contentType, cacheControl: oneYear });
  if (!error) return;
  const { data } = await files.info(path);
  if (data?.size !== file.size) throw error;
}
