import { Page, Waiting } from "@/ui/layout";

export default function Loading() {
  return (
    <Page wide>
      <Waiting className="h-9 w-3/5 md:h-13 xl:h-16" />
      <Waiting className="mt-32 h-80 md:mt-28 lg:mt-20 lg:mr-[25rem]" />
    </Page>
  );
}
