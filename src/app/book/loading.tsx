import { Page, Waiting } from "@/ui/layout";

export default function Loading() {
  return (
    <Page wide>
      <Waiting className="mb-6 h-10 w-2/5" />
      <Waiting className="h-80" />
    </Page>
  );
}
