/** Reads a request or an answer up to a number of bytes, whatever its headers say. Nothing if there is more. */
export async function readUpTo(body: ReadableStream<Uint8Array<ArrayBuffer>> | null, most: number): Promise<Blob | null> {
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  const reader = body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > most) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    parts.push(value);
  }
  return new Blob(parts);
}
