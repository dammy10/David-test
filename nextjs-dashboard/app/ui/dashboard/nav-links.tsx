"use client";

import {
  UserGroupIcon,
  HomeIcon,
  DocumentDuplicateIcon,
  ShoppingCartIcon,
  InformationCircleIcon,
  Cog6ToothIcon,
} from "@heroicons/react/24/outline";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { useTranslations } from "@/app/ui/preferences-provider";

const links = [
  { name: "Home", href: "/dashboard", icon: HomeIcon },
  { name: "Invoices", href: "/dashboard/invoices", icon: DocumentDuplicateIcon },
  { name: "Customers", href: "/dashboard/customers", icon: UserGroupIcon },
  { name: "Products", href: "/dashboard/products", icon: ShoppingCartIcon },
  { name: "About", href: "/dashboard/about", icon: InformationCircleIcon },
  { name: "Settings", href: "/dashboard/settings", icon: Cog6ToothIcon },
];

export default function NavLinks() {
  const pathname = usePathname();
  const t = useTranslations();

  return (
    <nav aria-label={t("Dashboard navigation")} className="grid grid-cols-2 gap-1 min-[400px]:grid-cols-3 md:flex md:flex-col">
      {links.map(({ name, href, icon: Icon }) => {
        const active = pathname === href || (href !== "/dashboard" && pathname.startsWith(href + "/"));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={clsx(
              "flex min-h-10 items-center gap-2 rounded-md px-2 py-2 text-sm font-medium hover:bg-sky-100 hover:text-blue-700 md:px-3",
              active ? "bg-sky-100 text-blue-700" : "bg-gray-50",
            )}
          >
            <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{t(name)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
