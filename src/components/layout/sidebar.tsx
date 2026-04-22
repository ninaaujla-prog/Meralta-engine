"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutGrid,
  Kanban,
  Inbox,
  Bookmark,
  TrendingUp,
  Brain,
  Shield,
  MessageSquarePlus,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "This Week's Slate", icon: LayoutGrid },
  { href: "/pipeline", label: "Pipeline Board", icon: Kanban },
  { href: "/seed-inbox", label: "Seed Inbox", icon: Inbox },
  { href: "/buyer-intel", label: "Buyer Intel", icon: MessageSquarePlus },
  { href: "/standing-ideas", label: "Standing Ideas", icon: Bookmark },
  { href: "/market-intel", label: "Market Intel", icon: TrendingUp },
  { href: "/taste-profile", label: "Taste Profile", icon: Brain },
  { href: "/competitive-watch", label: "Competitive Watch", icon: Shield },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-56 shrink-0 flex flex-col border-r border-border bg-sidebar h-full">
      <div className="px-4 py-5 border-b border-sidebar-border">
        <div className="text-sm font-semibold text-sidebar-foreground tracking-wide uppercase">
          Meralta
        </div>
        <div className="text-xs text-muted-foreground mt-0.5">Dev Engine</div>
      </div>

      <nav className="flex-1 px-2 py-3 space-y-0.5">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const isActive = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors group",
                isActive
                  ? "bg-sidebar-accent text-sidebar-foreground font-medium"
                  : "text-muted-foreground hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="flex-1 truncate">{label}</span>
              {isActive && (
                <ChevronRight className="w-3 h-3 text-primary opacity-60" />
              )}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
