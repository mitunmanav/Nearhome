/** Files for tests that begin the way a real one does. */
const from = (type: string, first: number[]) => new Blob([new Uint8Array(first), "the rest of the file"], { type });
export const jpeg = () => from("image/jpeg", [0xff, 0xd8, 0xff, 0xe0]);
/** Says that it is a JPEG, and is something else. */
export const otherAsJpeg = () => from("image/jpeg", [0x25, 0x50, 0x44, 0x46]);
