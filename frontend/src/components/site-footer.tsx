import Link from "next/link";

const footerLinks = [
  { href: "/about", label: "About" },
  { href: "/faq", label: "FAQ" },
  { href: "/privacy", label: "Privacy" },
];

export function SiteFooter() {
  return (
    <footer className="mt-4 border-t border-stone-200/80 bg-[#fbfaf7]">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-5 py-8 text-xs leading-5 text-stone-500 sm:px-8 lg:px-12">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p>IsItBrand helps you explore a name before you build around it.</p>
          <nav aria-label="Footer navigation">
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              {footerLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    className="rounded-md font-medium text-stone-600 transition-colors hover:text-stone-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
                    href={link.href}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <p>Availability is never guaranteed. Confirm directly with each platform.</p>
      </div>
    </footer>
  );
}
