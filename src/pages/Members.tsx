import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Users, Shield, ShieldCheck, GraduationCap,
  ArrowUpCircle, ArrowDownCircle, Search
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import type { Database } from "@/integrations/supabase/types";
import campusHero from "@/assets/campus-hero.jpg";

type AppRole = Database["public"]["Enums"]["app_role"];

interface Member {
  user_id: string;
  username: string;
  role: AppRole;
}

const roleConfig: Record<string, { icon: typeof Users; className: string; label: string }> = {
  teacher: { icon: ShieldCheck, className: "bg-teacher/20 text-teacher border-teacher/30", label: "Teacher" },
  moderator: { icon: Shield, className: "bg-moderator/20 text-moderator border-moderator/30", label: "Moderator" },
  student: { icon: GraduationCap, className: "bg-student/20 text-student border-student/30", label: "Student" },
};

export default function Members() {
  const { user, role: myRole } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const { toast } = useToast();

  const canManage = myRole === "teacher" || myRole === "moderator";

  const loadMembers = async () => {
    const { data: profiles } = await supabase.from("profiles").select("user_id, username");
    const { data: roles } = await supabase.from("user_roles").select("user_id, role");

    if (profiles && roles) {
      const roleMap = new Map<string, AppRole>();
      roles.forEach((r) => {
        const existing = roleMap.get(r.user_id);
        if (!existing || r.role === "teacher" || (r.role === "moderator" && existing === "student")) {
          roleMap.set(r.user_id, r.role);
        }
      });

      setMembers(
        profiles.map((p) => ({
          user_id: p.user_id,
          username: p.username,
          role: roleMap.get(p.user_id) ?? "student",
        })).sort((a, b) => {
          const order = { teacher: 0, moderator: 1, student: 2 };
          return (order[a.role as keyof typeof order] ?? 2) - (order[b.role as keyof typeof order] ?? 2);
        })
      );
    }
    setLoading(false);
  };

  useEffect(() => { loadMembers(); }, []);

  const changeRole = async (userId: string, currentRole: AppRole, newRole: AppRole) => {
    await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", currentRole);
    const { error } = await supabase.from("user_roles").insert({ user_id: userId, role: newRole });
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Role updated", description: `User is now ${newRole}` });
      loadMembers();
    }
  };

  const filtered = members.filter((m) =>
    m.username.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AppLayout>
      {/* Hero */}
      <div className="relative h-36 shrink-0 overflow-hidden">
        <img src={campusHero} alt="" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-primary/85 to-primary/55" />
        <div className="relative z-10 flex items-center h-full px-6 gap-3">
          <Users className="w-6 h-6 text-primary-foreground/80" />
          <div>
            <h2 className="text-xl font-bold text-primary-foreground">Members</h2>
            <p className="text-sm text-primary-foreground/70">{members.length} users in this workspace</p>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="border-b border-border bg-card px-6 py-3 flex items-center gap-3 shrink-0">
        <Search className="w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search members..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-8 text-xs max-w-xs"
        />
      </div>

      <div className="flex-1 overflow-y-auto chat-scrollbar p-6">
        {loading && <p className="text-sm text-muted-foreground">Loading...</p>}
        <div className="max-w-2xl space-y-2">
          {filtered.map((m) => {
            const config = roleConfig[m.role] ?? roleConfig.student;
            const Icon = config.icon;
            const isMe = m.user_id === user?.id;

            return (
              <div
                key={m.user_id}
                className="flex items-center gap-4 p-4 rounded-lg bg-card border border-border animate-fade-in"
              >
                <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-sm font-medium text-foreground">
                  {m.username[0]?.toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">
                    {m.username} {isMe && <span className="text-muted-foreground">(you)</span>}
                  </p>
                  <Badge variant="outline" className={`text-[10px] px-1.5 py-0 mt-0.5 ${config.className}`}>
                    <Icon className="w-3 h-3 mr-1" />
                    {config.label}
                  </Badge>
                </div>

                {/* Role management buttons for teachers and moderators */}
                {canManage && !isMe && (
                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                    {m.role === "student" && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[11px] gap-1 border-moderator/30 text-moderator hover:bg-moderator/10"
                          onClick={() => changeRole(m.user_id, "student", "moderator")}
                        >
                          <ArrowUpCircle className="w-3 h-3" />
                          Moderator
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[11px] gap-1 border-teacher/30 text-teacher hover:bg-teacher/10"
                          onClick={() => changeRole(m.user_id, "student", "teacher")}
                        >
                          <ArrowUpCircle className="w-3 h-3" />
                          Teacher
                        </Button>
                      </>
                    )}
                    {m.role === "moderator" && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[11px] gap-1 border-teacher/30 text-teacher hover:bg-teacher/10"
                          onClick={() => changeRole(m.user_id, "moderator", "teacher")}
                        >
                          <ArrowUpCircle className="w-3 h-3" />
                          Teacher
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[11px] gap-1 border-destructive/30 text-destructive hover:bg-destructive/10"
                          onClick={() => changeRole(m.user_id, "moderator", "student")}
                        >
                          <ArrowDownCircle className="w-3 h-3" />
                          Student
                        </Button>
                      </>
                    )}
                    {m.role === "teacher" && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[11px] gap-1 border-moderator/30 text-moderator hover:bg-moderator/10"
                          onClick={() => changeRole(m.user_id, "teacher", "moderator")}
                        >
                          <ArrowDownCircle className="w-3 h-3" />
                          Moderator
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[11px] gap-1 border-destructive/30 text-destructive hover:bg-destructive/10"
                          onClick={() => changeRole(m.user_id, "teacher", "student")}
                        >
                          <ArrowDownCircle className="w-3 h-3" />
                          Student
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </AppLayout>
  );
}
