/** Dark from the first moment, so no bright page flashes at bedtime. */
export default function Loading() {
  return <div role="status" aria-label="Loading" className="fixed inset-0 bg-night" />;
}
