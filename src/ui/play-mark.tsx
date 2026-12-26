export function PlayMark({ playing, small = false }: { playing: boolean; small?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={small ? "size-6" : "size-8"} aria-hidden="true">
      {playing ? (
        <path d="M8 5v14m8-14v14" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
      ) : (
        <path fill="currentColor" d="M4 4q0-4 4-2l14 8q3 2 0 4L8 22q-4 2-4-2z" />
      )}
    </svg>
  );
}
