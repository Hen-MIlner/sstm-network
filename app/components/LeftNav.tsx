import Link from "next/link";

const items = [
  { href: "/", label: "Home" },
  { href: "/profile", label: "My Profile" },
  { href: "/friends", label: "Friends" },
  { href: "/photos", label: "Photos" },
  { href: "/messages", label: "Messages" },
  { href: "/notifications", label: "Notifications" },
  { href: "/settings", label: "Settings" },
];

export default function LeftNav() {
  return (
    <nav className="card sticky top-20 hidden h-fit w-56 shrink-0 flex-col gap-1 md:flex">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="flex min-h-11 items-center rounded px-3 font-medium hover:bg-brand-light"
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
