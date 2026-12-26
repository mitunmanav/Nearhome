import type { Metadata } from "next";

import { Book } from "@/features/book/book";
import { bookStories } from "@/features/book/queries";
import { requireRoleFrom } from "@/features/family/queries";
import { elderText } from "@/features/story/elder-text";
import { ButtonLink } from "@/ui/button";
import { Page, Problem } from "@/ui/layout";

export const metadata: Metadata = { title: "Family book" };

const backTo = { parent: "/home", child: "/kid", grandparent: "/tell" };

/** Stories and drawings in one place, for everyone in the family. */
export default async function BookPage() {
  const { me } = await requireRoleFrom("/demo/book", ["child", "parent", "grandparent"]);
  // Only the grandparent's screens speak their language. The others are in English.
  const language = me.role === "grandparent" ? me.language : "en-IN";
  const stories = await bookStories(language);
  const { text, lang } = elderText(language);
  return (
    <Page
      wide
      home="/open"
      aside={
        <ButtonLink href={backTo[me.role]} look="quiet" lang={lang}>
          {text.call.back}
        </ButtonLink>
      }
    >
      <h1 lang={lang} className="mb-6 text-4xl md:text-6xl short:text-3xl">
        {text.book.link}
      </h1>
      {stories ? (
        <Book stories={stories} role={me.role} language={language} />
      ) : (
        <div lang={lang}>
          <Problem>{text.book.noBook}</Problem>
        </div>
      )}
    </Page>
  );
}
