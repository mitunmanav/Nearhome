/** Dark from the first moment, because the child may come here at bedtime. */
export default function Loading() {
  return <div role="status" aria-label="Loading" className="fixed inset-0 bg-night" />;
}
