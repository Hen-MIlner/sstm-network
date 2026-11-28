import Link from "next/link";

const items = [
  { href: "/", label: "Home" },
  { href: "/friends", label: "Friends" },
  { href: "/photos", label: "Photos" },
  { href: "/messages", label: "Messages" },
  { href: "/notifications", label: "Alerts" },
];

export default function MobileNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-line bg-card md:hidden">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="flex min-h-14 items-center justify-center text-xs font-semibold"
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
