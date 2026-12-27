/** Is this really a JPEG? Its first bytes say so. A name or a type can be wrong. */
export async function isJpeg(file: Blob): Promise<boolean> {
  const [a, b, c] = new Uint8Array(await file.slice(0, 3).arrayBuffer());
  return a === 0xff && b === 0xd8 && c === 0xff;
}
