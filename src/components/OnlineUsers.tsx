import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Badge } from "@/components/ui/badge";
import { Users } from "lucide-react";

interface OnlineUser {
  user_id: string;
  username: string;
}

export function OnlineUsers() {
  const { user, profile } = useAuth();
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);
  const [joinLeaveEvents, setJoinLeaveEvents] = useState<string[]>([]);

  useEffect(() => {
    if (!user || !profile) return;

    const channel = supabase.channel("online-users", {
      config: { presence: { key: user.id } },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const users: OnlineUser[] = [];
        for (const key of Object.keys(state)) {
          const presences = state[key] as any[];
          if (presences.length > 0) {
            users.push({ user_id: key, username: presences[0].username });
          }
        }
        setOnlineUsers(users);
      })
      .on("presence", { event: "join" }, ({ newPresences }) => {
        const joined = (newPresences as any[])?.[0]?.username;
        if (joined && joined !== profile.username) {
          setJoinLeaveEvents((prev) => [`${joined} joined`, ...prev].slice(0, 3));
        }
      })
      .on("presence", { event: "leave" }, ({ leftPresences }) => {
        const left = (leftPresences as any[])?.[0]?.username;
        if (left && left !== profile.username) {
          setJoinLeaveEvents((prev) => [`${left} left`, ...prev].slice(0, 3));
        }
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ username: profile.username });
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, profile]);

  return (
    <div className="p-3">
      <div className="flex items-center gap-2 mb-3 px-1">
        <Users className="w-3.5 h-3.5 text-muted-foreground" />
        <span className="text-xs font-semibold text-sidebar-foreground/70 uppercase tracking-wider">Online</span>
        <Badge variant="secondary" className="text-[10px] px-1.5 py-0 ml-auto bg-success/20 text-success border-success/30">
          {onlineUsers.length}
        </Badge>
      </div>
      <div className="space-y-1 max-h-32 overflow-y-auto chat-scrollbar">
        {onlineUsers.map((u) => (
          <div key={u.user_id} className="flex items-center gap-2 px-2 py-1.5 rounded-md text-xs text-sidebar-foreground/80">
            <span className="w-2 h-2 rounded-full bg-success shrink-0 animate-pulse" />
            <span className="truncate">{u.username}</span>
          </div>
        ))}
        {onlineUsers.length === 0 && (
          <p className="text-[11px] text-sidebar-foreground/40 px-2">No one online</p>
        )}
      </div>
      {/* Join/Leave events */}
      {joinLeaveEvents.length > 0 && (
        <div className="mt-2 space-y-0.5 border-t border-sidebar-border pt-2">
          {joinLeaveEvents.map((evt, i) => (
            <p key={i} className="text-[10px] text-sidebar-foreground/40 px-2 truncate">
              {evt.includes("joined") ? "🟢" : "🔴"} {evt}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
