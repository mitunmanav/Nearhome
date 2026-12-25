/** The sound that describes a drawing lies beside its picture. The database accepts exactly this name. */
export const soundPath = (picturePath: string) => picturePath.replace(/\.(webp|jpg)$/, ".mp3");
