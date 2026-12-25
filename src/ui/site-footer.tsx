import Link from "next/link";

const pages = [
  { name: "How it works", href: "/how-it-works" },
  { name: "Questions and answers", href: "/faq" },
  { name: "Privacy", href: "/privacy" },
];

/** The way to the help pages, for the end of a screen. On a dark screen it turns light, like the header. */
export function SiteFooter({ className = "" }: { className?: string }) {
  return (
    <footer className={`mt-12 border-t-2 border-line pt-3 text-soft transition-colors duration-500 group-has-data-[night=true]/page:text-day short:mt-6 ${className}`}>
      <nav aria-label="Help">
        <ul className="flex flex-wrap gap-x-7">
          {pages.map(({ name, href }) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center text-current underline underline-offset-4 hover:no-underline">
                {name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </footer>
  );
}
