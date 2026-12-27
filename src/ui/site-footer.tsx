import Link from "next/link";

/** The public code. */
export const codeAddress = "https://github.com/mitunmanav/Nearhome";

export const sitePages = [
  { name: "For your own family", href: "/how-it-works" },
  { name: "Questions", href: "/faq" },
  { name: "Privacy", href: "/privacy" },
  { name: "Code", href: codeAddress },
];

const look = "inline-flex min-h-11 items-center text-current underline underline-offset-4 hover:no-underline";

/** The way to the help pages, the same on the front page and at the end of the other screens. Two rows of two on a phone, then one row. */
export function SiteLinks({ className = "" }: { className?: string }) {
  return (
    <nav aria-label="Help">
      <ul className={`grid grid-cols-[auto_auto] gap-x-7 sm:flex sm:flex-wrap ${className}`}>
        {sitePages.map(({ name, href }) => (
          <li key={href}>
            {href.startsWith("/") ? (
              <Link href={href} className={look}>
                {name}
              </Link>
            ) : (
              <a href={href} className={look}>
                {name}
              </a>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** For the end of a screen. On a dark screen it turns light, like the header. */
export function SiteFooter({ className = "" }: { className?: string }) {
  return (
    <footer className={`mt-12 border-t border-line pt-3 text-soft transition-colors duration-500 group-has-data-[night=true]/page:text-day short:mt-6 ${className}`}>
      <SiteLinks />
    </footer>
  );
}
