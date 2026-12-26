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

const quotaMessage = "storage_quota";

/** The database refused a new story or recipe because the family or app storage is full. Tapping again won't help until room is freed. */
export class StorageQuotaError extends Error {
  constructor() {
    super(quotaMessage);
    this.name = "StorageQuotaError";
  }
}

const wordsOf = (error: unknown) =>
  typeof error === "object" && error !== null && "message" in error
    ? String((error as { message: unknown }).message)
    : error instanceof Error
      ? error.message
      : "";

export const isQuotaError = (error: unknown) => error instanceof StorageQuotaError || wordsOf(error).includes(quotaMessage);

/** Server refusals that won't change by waiting for the internet. Network failures and timeouts do. */
const refusal = /storage_quota|row-level security|maximum allowed size|exceeded the maximum|payload too large|invalid mime|mime type|not allowed/i;
export const isPermanentUploadError = (error: unknown) => isQuotaError(error) || refusal.test(wordsOf(error));
