"use client";

import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import type { UserProfile } from "@/lib/supabase/database.types";
import { LogOut } from "lucide-react";

export function Header({ user }: { user: UserProfile | null }) {
  const router = useRouter();
  const supabase = createClient();

  async function signOut() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  return (
    <header className="h-12 border-b border-border flex items-center justify-between px-6 shrink-0">
      <div />
      {user && (
        <div className="flex items-center gap-3">
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold text-white"
            style={{ backgroundColor: user.avatar_color }}
          >
            {user.display_name.charAt(0)}
          </div>
          <span className="text-sm text-muted-foreground">{user.display_name}</span>
          <button
            onClick={signOut}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      )}
    </header>
  );
}
