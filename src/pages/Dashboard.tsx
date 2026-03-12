import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MessageSquare, Megaphone, Archive, Users, BarChart3, ArrowRight, Bell, Upload, File } from "lucide-react";
import { format } from "date-fns";
import campusHero from "@/assets/campus-hero.jpg";
import libraryBg from "@/assets/library-bg.jpg";

interface RecentAnnouncement {
  id: string;
  title: string;
  type: string;
  created_at: string;
}

interface RecentFile {
  id: string;
  file_name: string;
  file_type: string;
  archive_date: string;
}

const typeBadge: Record<string, string> = {
  notice: "bg-primary/10 text-primary border-primary/20",
  exam: "bg-destructive/10 text-destructive border-destructive/20",
  deadline: "bg-accent/10 text-accent-foreground border-accent/20",
};

export default function Dashboard() {
  const { profile, role } = useAuth();
  const [stats, setStats] = useState({ messages: 0, members: 0, announcements: 0, archives: 0 });
  const [recentAnnouncements, setRecentAnnouncements] = useState<RecentAnnouncement[]>([]);
  const [recentFiles, setRecentFiles] = useState<RecentFile[]>([]);

  useEffect(() => {
    const load = async () => {
      const [msgRes, memRes, annRes, archRes] = await Promise.all([
        supabase.from("messages").select("id", { count: "exact", head: true }),
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("announcements").select("id", { count: "exact", head: true }),
        supabase.from("archives").select("id", { count: "exact", head: true }),
      ]);
      setStats({
        messages: msgRes.count ?? 0,
        members: memRes.count ?? 0,
        announcements: annRes.count ?? 0,
        archives: archRes.count ?? 0,
      });

      const { data: ann } = await supabase
        .from("announcements")
        .select("id, title, type, created_at")
        .order("created_at", { ascending: false })
        .limit(3);
      if (ann) setRecentAnnouncements(ann);

      const { data: rf } = await supabase
        .from("archive_files")
        .select("id, file_name, file_type, archive_date")
        .order("created_at", { ascending: false })
        .limit(5);
      if (rf) setRecentFiles(rf);
    };
    load();
  }, []);

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return "Good Morning";
    if (h < 17) return "Good Afternoon";
    return "Good Evening";
  };

  const quickLinks = [
    { to: "/chat", icon: MessageSquare, label: "Live Chat", desc: "Join the conversation", color: "text-primary" },
    { to: "/announcements", icon: Megaphone, label: "Announcements", desc: "View latest notices", color: "text-accent-foreground" },
    { to: "/archive", icon: Archive, label: "Archive", desc: "Browse saved chats", color: "text-success" },
    { to: "/members", icon: Users, label: "Members", desc: "View classmates", color: "text-moderator" },
    ...(role === "teacher" ? [{ to: "/analytics", icon: BarChart3, label: "Analytics", desc: "View dashboard stats", color: "text-teacher" }] : []),
  ];

  return (
    <AppLayout>
      {/* Hero Section */}
      <div className="relative h-56 shrink-0 overflow-hidden">
        <img src={campusHero} alt="University campus" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-primary/90 to-primary/60" />
        <div className="relative z-10 flex flex-col justify-center h-full px-8">
          <p className="text-primary-foreground/70 text-sm font-medium mb-1">{greeting()}</p>
          <h1 className="text-3xl font-bold text-primary-foreground mb-2">
            Welcome back, {profile?.username ?? "Student"}!
          </h1>
          <p className="text-primary-foreground/80 text-sm max-w-lg">
            Your academic communication hub — stay connected with classmates, teachers, and important updates.
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto chat-scrollbar">
        <div className="p-6 space-y-6 max-w-5xl mx-auto">
          {/* Stats Row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Messages Today", value: stats.messages, icon: MessageSquare, color: "text-primary" },
              { label: "Members", value: stats.members, icon: Users, color: "text-moderator" },
              { label: "Announcements", value: stats.announcements, icon: Megaphone, color: "text-accent-foreground" },
              { label: "Archives", value: stats.archives, icon: Archive, color: "text-success" },
            ].map((s) => (
              <Card key={s.label} className="border-border">
                <CardContent className="pt-5 pb-4 px-5">
                  <div className="flex items-center justify-between mb-2">
                    <s.icon className={`w-5 h-5 ${s.color}`} />
                    <span className="text-2xl font-bold text-foreground">{s.value}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Quick Navigation */}
          <div>
            <h2 className="text-sm font-semibold text-foreground mb-3">Quick Access</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {quickLinks.map((link) => (
                <Link key={link.to} to={link.to}>
                  <Card className="hover:border-primary/30 transition-colors cursor-pointer group">
                    <CardContent className="pt-5 pb-4 px-5 flex items-center gap-4">
                      <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                        <link.icon className={`w-5 h-5 ${link.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground">{link.label}</p>
                        <p className="text-xs text-muted-foreground">{link.desc}</p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>

          {/* Three Column: Announcements + Recent Files + Campus Image */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div>
              <h2 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <Bell className="w-4 h-4 text-muted-foreground" />
                Recent Announcements
              </h2>
              {recentAnnouncements.length === 0 ? (
                <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">No announcements yet.</CardContent></Card>
              ) : (
                <div className="space-y-2">
                  {recentAnnouncements.map((a) => (
                    <Card key={a.id}>
                      <CardContent className="py-3 px-4 flex items-center gap-3">
                        <Badge variant="outline" className={`text-[10px] px-1.5 py-0 shrink-0 ${typeBadge[a.type] ?? typeBadge.notice}`}>
                          {a.type === "exam" ? "Exam" : a.type === "deadline" ? "Deadline" : "Notice"}
                        </Badge>
                        <span className="text-sm flex-1 truncate text-foreground">{a.title}</span>
                        <span className="text-[10px] text-muted-foreground shrink-0">{format(new Date(a.created_at), "MMM d")}</span>
                      </CardContent>
                    </Card>
                  ))}
                  <Link to="/announcements" className="text-xs text-primary hover:underline flex items-center gap-1 mt-1">
                    View all <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              )}
            </div>

            {/* Recent Uploads */}
            <div>
              <h2 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <Upload className="w-4 h-4 text-muted-foreground" />
                Recent Uploads
              </h2>
              {recentFiles.length === 0 ? (
                <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">No files uploaded yet.</CardContent></Card>
              ) : (
                <div className="space-y-2">
                  {recentFiles.map((f) => (
                    <Card key={f.id}>
                      <CardContent className="py-3 px-4 flex items-center gap-3">
                        <File className="w-4 h-4 text-muted-foreground shrink-0" />
                        <span className="text-sm flex-1 truncate text-foreground">{f.file_name}</span>
                        <span className="text-[10px] text-muted-foreground shrink-0">{f.archive_date}</span>
                      </CardContent>
                    </Card>
                  ))}
                  <Link to="/archive" className="text-xs text-primary hover:underline flex items-center gap-1 mt-1">
                    View all <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              )}
            </div>

            <div className="rounded-xl overflow-hidden border border-border">
              <img src={libraryBg} alt="University library" className="w-full h-full object-cover min-h-[200px]" />
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
