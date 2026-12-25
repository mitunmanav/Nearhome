import { Page, Waiting } from "@/ui/layout";

export default function Loading() {
  return (
    <Page wide>
      <Waiting className="mb-5 h-12 w-3/5 md:h-16 lg:h-[4.6rem] short:h-9" />
      <Waiting className="h-[31rem] md:mt-[5.25rem] md:h-[29rem] lg:h-[42rem] short:h-96" />
    </Page>
  );
}
