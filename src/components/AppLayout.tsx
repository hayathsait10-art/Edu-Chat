import { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { MessageSquare, Archive, Users, LogOut, Megaphone, User, BarChart3, Home, GraduationCap, HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { NotificationBell } from "@/components/NotificationBell";
import { ThemeToggle } from "@/components/ThemeToggle";
import { OnlineUsers } from "@/components/OnlineUsers";

const navItems = [
  { to: "/dashboard", icon: Home, label: "Dashboard" },
  { to: "/chat", icon: MessageSquare, label: "Live Chat" },
  { to: "/announcements", icon: Megaphone, label: "Announcements" },
  { to: "/archive", icon: Archive, label: "Archive" },
  { to: "/members", icon: Users, label: "Members" },
  { to: "/profile", icon: User, label: "Profile" },
  { to: "/help", icon: HelpCircle, label: "Help & Guide" },
];

const teacherNav = [
  { to: "/analytics", icon: BarChart3, label: "Analytics" },
];

const roleBadgeClass: Record<string, string> = {
  teacher: "bg-teacher/20 text-teacher border-teacher/30",
  moderator: "bg-moderator/20 text-moderator border-moderator/30",
  student: "bg-student/20 text-student border-student/30",
};

export default function AppLayout({ children }: { children: ReactNode }) {
  const { profile, role, signOut } = useAuth();
  const location = useLocation();

  const allNav = [...navItems, ...(role === "teacher" ? teacherNav : [])];

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-sidebar flex flex-col shrink-0">
        <div className="p-5 border-b border-sidebar-border">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-sidebar-primary" />
            <div>
              <h1 className="text-lg font-bold text-sidebar-primary">EduChat</h1>
              <p className="text-[10px] text-sidebar-foreground/50">Academic Communication</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto chat-scrollbar">
          {allNav.map(({ to, icon: Icon, label }) => {
            const active = location.pathname === to;
            return (
              <Link
                key={to}
                to={to}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Online Users */}
        <div className="border-t border-sidebar-border">
          <OnlineUsers />
        </div>

        {/* User info */}
        <div className="p-4 border-t border-sidebar-border">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-full bg-sidebar-accent flex items-center justify-center text-sidebar-foreground text-sm font-medium">
              {profile?.username?.[0]?.toUpperCase() ?? "?"}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-sidebar-foreground truncate">
                {profile?.username ?? "User"}
              </p>
              <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${roleBadgeClass[role]}`}>
                {role}
              </Badge>
            </div>
            <NotificationBell />
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button
              variant="ghost"
              size="sm"
              onClick={signOut}
              className="flex-1 justify-start text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Sign out
            </Button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header Navigation Bar */}
        <header className="h-12 border-b border-border bg-card flex items-center justify-between px-6 shrink-0">
          <div className="flex items-center gap-4">
            {allNav.map(({ to, label }) => {
              const active = location.pathname === to;
              return (
                <Link
                  key={to}
                  to={to}
                  className={`text-xs font-medium transition-colors pb-0.5 ${
                    active
                      ? "text-primary border-b-2 border-primary"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </div>
          <div className="flex items-center gap-3">
            <NotificationBell />
            <span className="text-xs text-muted-foreground">{profile?.username}</span>
          </div>
        </header>

        {/* Main content area */}
        <main className="flex-1 flex flex-col overflow-hidden">{children}</main>

        {/* Footer */}
        <footer className="h-10 border-t border-border bg-card flex items-center justify-between px-6 shrink-0">
          <p className="text-[11px] text-muted-foreground">© 2026 EduChat — Academic Communication Platform</p>
          <div className="flex items-center gap-4">
            <Link to="/help" className="text-[11px] text-muted-foreground hover:text-foreground transition-colors">Help</Link>
            <Link to="/profile" className="text-[11px] text-muted-foreground hover:text-foreground transition-colors">Profile</Link>
            <Link to="/chat" className="text-[11px] text-muted-foreground hover:text-foreground transition-colors">Chat</Link>
            <Link to="/archive" className="text-[11px] text-muted-foreground hover:text-foreground transition-colors">Archive</Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
