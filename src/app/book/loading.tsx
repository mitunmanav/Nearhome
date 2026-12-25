import { Page, Waiting } from "@/ui/layout";

export default function Loading() {
  return (
    <Page wide>
      <Waiting className="mb-6 h-10 w-2/5 md:h-[4.2rem] short:h-8" />
      <Waiting className="h-96 md:h-[34rem] md:w-1/2 lg:w-1/3" />
    </Page>
  );
}
