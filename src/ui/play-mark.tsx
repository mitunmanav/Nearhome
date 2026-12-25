export function PlayMark({ playing, small = false }: { playing: boolean; small?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={small ? "size-6" : "size-8"} fill="currentColor" aria-hidden="true">
      {playing ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 4.8v14.4a.8.8 0 0 0 1.2.7l11.4-7.2a.8.8 0 0 0 0-1.4L9.2 4.1a.8.8 0 0 0-1.2.7z" />}
    </svg>
  );
}
