/** The two things needed from a Supabase bucket. Tests bring their own. */
export type Folder = {
  list(path: string, options: { limit: number; offset: number }): Promise<{ data: { id: string | null; name: string }[] | null; error: Error | null }>;
  remove(paths: string[]): Promise<{ error: Error | null }>;
};

const atOnce = 100;
const mostRounds = 3;
/** Ours are three deep. This only stops a walk that would never end. */
const deepest = 6;

/** Every file under a folder. Supabase lists one level and 100 entries at a time, and a folder has no id. */
export async function filesIn(files: Folder, folder: string, depth = 0): Promise<string[]> {
  if (depth > deepest) throw new Error("folder too deep");
  const found: string[] = [];
  for (let offset = 0; ; offset += atOnce) {
    const { data, error } = await files.list(folder, { limit: atOnce, offset });
    if (error || !data) throw error ?? new Error("no list");
    for (const entry of data) {
      const path = `${folder}/${entry.name}`;
      if (entry.id === null) found.push(...(await filesIn(files, path, depth + 1)));
      else found.push(path);
    }
    if (data.length < atOnce) return found;
  }
}

/**
 * Removes everything under a folder and says whether it is empty now. Supabase leaves out files
 * that the rules don't let go, without an error, and a phone may send one in between. So it looks
 * again after each round. Doing it once more goes on where it stopped.
 */
export async function emptyFolder(files: Folder, folder: string): Promise<boolean> {
  for (let round = 0; round < mostRounds; round += 1) {
    const paths = await filesIn(files, folder);
    if (!paths.length) return true;
    for (let i = 0; i < paths.length; i += atOnce) {
      const { error } = await files.remove(paths.slice(i, i + atOnce));
      if (error) throw error;
    }
  }
  return (await filesIn(files, folder)).length === 0;
}
