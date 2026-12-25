import { Page, Waiting } from "@/ui/layout";

export default function Loading() {
  return (
    <Page wide>
      <Waiting className="mb-8 h-11 w-3/5" />
      <Waiting className="h-40" />
    </Page>
  );
}
