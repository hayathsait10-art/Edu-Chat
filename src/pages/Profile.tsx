import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { FilePreview } from "@/components/FilePreview";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import {
  User, Users, Clock, Upload, FileText, Music, Video,
  File as FileIcon, Shield, GraduationCap, CalendarDays,
  Mail, Activity, Archive, ChevronRight, Sparkles,
  ArrowUpCircle, ArrowDownCircle, FolderLock, Download, Trash2,
  KeyRound, Camera, HardDrive
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

interface MemberInfo {
  user_id: string;
  username: string;
  role: AppRole;
}

interface UploadedFile {
  id: string;
  file_url: string;
  file_name: string;
  file_type: string;
  file_size: number | null;
  created_at: string;
}

interface PrivateFile {
  id: string;
  file_url: string;
  file_name: string;
  file_type: string;
  file_size: number | null;
  created_at: string;
}

const roleConfig: Record<string, { icon: typeof Shield; label: string; gradient: string; badge: string }> = {
  teacher: {
    icon: Shield,
    label: "Teacher",
    gradient: "from-purple-500/20 to-indigo-500/20",
    badge: "bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/25",
  },
  moderator: {
    icon: Activity,
    label: "Moderator",
    gradient: "from-sky-500/20 to-cyan-500/20",
    badge: "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/25",
  },
  student: {
    icon: GraduationCap,
    label: "Student",
    gradient: "from-emerald-500/20 to-teal-500/20",
    badge: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/25",
  },
};

function formatFileSize(bytes: number | null) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function fileIcon(type: string) {
  if (type.includes("audio") || type.includes("mp3")) return Music;
  if (type.includes("video") || type.includes("mp4")) return Video;
  if (type.includes("pdf") || type.includes("doc") || type.includes("txt")) return FileText;
  return FileIcon;
}

function StatCard({ icon: Icon, label, value }: { icon: typeof Clock; label: string; value: string | number }) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/50 border border-border/50">
      <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
        <Icon className="w-4 h-4 text-primary" />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-medium">{label}</p>
        <p className="text-sm font-semibold text-foreground truncate">{value}</p>
      </div>
    </div>
  );
}

function FileRow({ file }: { file: UploadedFile }) {
  const Icon = fileIcon(file.file_type);
  return (
    <FilePreview
      url={file.file_url}
      name={file.file_name}
      type={file.file_type}
      trigger={
        <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/40 hover:bg-muted/70 border border-border/40 hover:border-border transition-all cursor-pointer group">
          <div className="w-10 h-10 rounded-lg bg-primary/8 flex items-center justify-center shrink-0">
            <Icon className="w-5 h-5 text-primary/70" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{file.file_name}</p>
            <p className="text-[11px] text-muted-foreground">
              {format(new Date(file.created_at), "MMM d, yyyy")}
              {file.file_size ? ` · ${formatFileSize(file.file_size)}` : ""}
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground/50 group-hover:text-muted-foreground transition-colors" />
        </div>
      }
    />
  );
}

function EmptyState({ icon: Icon, message }: { icon: typeof FileText; message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="w-14 h-14 rounded-2xl bg-muted/60 flex items-center justify-center mb-3">
        <Icon className="w-6 h-6 text-muted-foreground/60" />
      </div>
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

export default function Profile() {
  const { user, profile, role } = useAuth();
  const { toast } = useToast();
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [savedFiles, setSavedFiles] = useState<UploadedFile[]>([]);
  const [privateFiles, setPrivateFiles] = useState<PrivateFile[]>([]);
  const [lastLogin, setLastLogin] = useState<string | null>(null);
  const [joinDate, setJoinDate] = useState<string | null>(null);
  const [messageCount, setMessageCount] = useState(0);
  const [members, setMembers] = useState<MemberInfo[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  // Avatar state
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // Storage stats
  const [storageUsed, setStorageUsed] = useState(0);
  const [fileCount, setFileCount] = useState(0);

  const canManageUsers = role === "teacher" || role === "moderator";

  const loadMembers = async () => {
    setLoadingMembers(true);
    const [profilesRes, rolesRes] = await Promise.all([
      supabase.from("profiles").select("user_id, username"),
      supabase.from("user_roles").select("user_id, role"),
    ]);

    if (profilesRes.data && rolesRes.data) {
      const roleMap = new Map<string, AppRole>();
      for (const r of rolesRes.data) {
        const current = roleMap.get(r.user_id);
        if (!current || (r.role === "teacher") || (r.role === "moderator" && current === "student")) {
          roleMap.set(r.user_id, r.role);
        }
      }
      const merged: MemberInfo[] = profilesRes.data.map((p) => ({
        user_id: p.user_id,
        username: p.username,
        role: roleMap.get(p.user_id) || "student",
      }));
      merged.sort((a, b) => {
        const order: Record<string, number> = { teacher: 0, moderator: 1, student: 2 };
        return (order[a.role] ?? 2) - (order[b.role] ?? 2);
      });
      setMembers(merged);
    }
    setLoadingMembers(false);
  };

  const changeRole = async (targetUserId: string, currentRole: AppRole, newRole: AppRole) => {
    await supabase.from("user_roles").delete().eq("user_id", targetUserId).eq("role", currentRole);
    const { error } = await supabase.from("user_roles").insert({ user_id: targetUserId, role: newRole });
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Role updated", description: `User is now ${newRole}` });
      loadMembers();
    }
  };

  const loadPrivateFiles = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("private_files")
      .select("id, file_url, file_name, file_type, file_size, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (data) setPrivateFiles(data as PrivateFile[]);
  };

  const deletePrivateFile = async (id: string) => {
    await supabase.from("private_files").delete().eq("id", id);
    setPrivateFiles((prev) => prev.filter((f) => f.id !== id));
    toast({ title: "Removed", description: "File removed from private folder." });
  };

  // Load avatar
  const loadAvatar = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("profiles")
      .select("avatar_url")
      .eq("user_id", user.id)
      .maybeSingle();
    if (data?.avatar_url) setAvatarUrl(data.avatar_url);
  };

  // Upload avatar
  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid file", description: "Please select an image file.", variant: "destructive" });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "Too large", description: "Max 5MB for profile pictures.", variant: "destructive" });
      return;
    }

    setUploadingAvatar(true);
    const ext = file.name.split(".").pop();
    const path = `${user.id}/avatar.${ext}`;

    const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
    if (uploadError) {
      toast({ title: "Upload failed", description: uploadError.message, variant: "destructive" });
      setUploadingAvatar(false);
      return;
    }

    const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
    const url = `${urlData.publicUrl}?t=${Date.now()}`;

    await supabase.from("profiles").update({ avatar_url: url }).eq("user_id", user.id);
    setAvatarUrl(url);
    setUploadingAvatar(false);
    toast({ title: "Updated!", description: "Profile picture changed." });
  };

  // Change password
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast({ title: "Too short", description: "Password must be at least 6 characters.", variant: "destructive" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: "Mismatch", description: "New passwords don't match.", variant: "destructive" });
      return;
    }

    setChangingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      toast({ title: "Failed", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Password changed!", description: "Your password has been updated." });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    }
    setChangingPassword(false);
  };

  // Load storage stats
  const loadStorageStats = async () => {
    if (!user) return;
    // Calculate from messages + archive_files + private_files
    const [msgRes, archiveRes, privateRes] = await Promise.all([
      supabase.from("messages").select("file_size").eq("user_id", user.id).not("file_url", "is", null),
      supabase.from("archive_files").select("file_size").eq("saved_by", user.id),
      supabase.from("private_files").select("file_size").eq("user_id", user.id),
    ]);
    let total = 0;
    let count = 0;
    const addSizes = (data: { file_size: number | null }[] | null) => {
      if (!data) return;
      for (const f of data) {
        if (f.file_size) { total += f.file_size; count++; }
      }
    };
    addSizes(msgRes.data);
    addSizes(archiveRes.data);
    addSizes(privateRes.data);
    setStorageUsed(total);
    setFileCount(count);
  };

  useEffect(() => {
    if (!user) return;

    Promise.all([
      supabase
        .from("messages")
        .select("id, file_url, file_name, file_type, file_size, created_at")
        .eq("user_id", user.id)
        .not("file_url", "is", null)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("archive_files")
        .select("id, file_url, file_name, file_type, file_size, created_at")
        .eq("saved_by", user.id)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("profiles")
        .select("last_login, created_at")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id),
    ]).then(([filesRes, savedRes, profileRes, msgCountRes]) => {
      if (filesRes.data) setUploadedFiles(filesRes.data as UploadedFile[]);
      if (savedRes.data) setSavedFiles(savedRes.data as UploadedFile[]);
      if (profileRes.data) {
        setLastLogin(profileRes.data.last_login);
        setJoinDate(profileRes.data.created_at);
      }
      if (msgCountRes.count !== null) setMessageCount(msgCountRes.count);
    });

    loadPrivateFiles();
    loadAvatar();
    loadStorageStats();
    if (canManageUsers) loadMembers();
  }, [user]);

  const cfg = roleConfig[role] || roleConfig.student;
  const RoleIcon = cfg.icon;

  const memberRoleBadge = (r: AppRole) => {
    const c = roleConfig[r] || roleConfig.student;
    const I = c.icon;
    return (
      <Badge variant="outline" className={`text-[11px] px-2 py-0.5 font-medium ${c.badge}`}>
        <I className="w-3 h-3 mr-1" />
        {c.label}
      </Badge>
    );
  };

  const STORAGE_LIMIT = 100 * 1024 * 1024; // 100MB display limit
  const storagePercent = Math.min((storageUsed / STORAGE_LIMIT) * 100, 100);

  return (
    <AppLayout>
      <div className="flex-1 overflow-y-auto chat-scrollbar">
        {/* Hero Banner */}
        <div className={`relative h-40 bg-gradient-to-br ${cfg.gradient} overflow-hidden`}>
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGNpcmNsZSBjeD0iMjAiIGN5PSIyMCIgcj0iMSIgZmlsbD0icmdiYSgwLDAsMCwwLjA0KSIvPjwvc3ZnPg==')] opacity-60" />
          <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-background to-transparent" />
        </div>

        <div className="max-w-3xl mx-auto px-6 -mt-16 relative z-10 pb-10">
          {/* Avatar + Identity */}
          <div className="flex items-end gap-5 mb-8">
            <div className="relative group">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="Avatar"
                  className="w-24 h-24 rounded-2xl border-4 border-background shadow-lg object-cover"
                />
              ) : (
                <div className="w-24 h-24 rounded-2xl bg-card border-4 border-background shadow-lg flex items-center justify-center text-3xl font-bold text-primary shrink-0">
                  {profile?.username?.[0]?.toUpperCase() ?? "?"}
                </div>
              )}
              <button
                onClick={() => avatarInputRef.current?.click()}
                className="absolute inset-0 rounded-2xl bg-foreground/0 group-hover:bg-foreground/40 flex items-center justify-center transition-colors cursor-pointer"
                disabled={uploadingAvatar}
              >
                <Camera className="w-6 h-6 text-background opacity-0 group-hover:opacity-100 transition-opacity" />
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarUpload}
              />
              {uploadingAvatar && (
                <div className="absolute inset-0 rounded-2xl bg-foreground/50 flex items-center justify-center">
                  <div className="w-6 h-6 border-2 border-background border-t-transparent rounded-full animate-spin" />
                </div>
              )}
            </div>
            <div className="pb-1 min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl font-bold text-foreground truncate">
                  {profile?.username ?? "User"}
                </h1>
                <Badge variant="outline" className={`text-xs px-2.5 py-0.5 font-medium ${cfg.badge}`}>
                  <RoleIcon className="w-3 h-3 mr-1" />
                  {cfg.label}
                </Badge>
              </div>
              <div className="flex items-center gap-1.5 mt-1.5 text-sm text-muted-foreground">
                <Mail className="w-3.5 h-3.5" />
                <span className="truncate">{user?.email}</span>
              </div>
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
            <StatCard
              icon={CalendarDays}
              label="Joined"
              value={joinDate ? formatDistanceToNow(new Date(joinDate), { addSuffix: true }) : "N/A"}
            />
            <StatCard
              icon={Clock}
              label="Last Active"
              value={lastLogin ? formatDistanceToNow(new Date(lastLogin), { addSuffix: true }) : "N/A"}
            />
            <StatCard
              icon={Sparkles}
              label="Messages"
              value={messageCount}
            />
            <StatCard
              icon={Upload}
              label="Files Shared"
              value={uploadedFiles.length}
            />
          </div>

          {/* Storage Status Card */}
          <Card className="border-border/60 shadow-sm mb-6">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-primary" />
                Storage Status
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted-foreground">{fileCount} files</span>
                <span className="text-xs font-medium text-foreground">
                  {formatFileSize(storageUsed)} / {formatFileSize(STORAGE_LIMIT)}
                </span>
              </div>
              <Progress value={storagePercent} className="h-2" />
              <p className="text-[11px] text-muted-foreground mt-2">
                {storagePercent < 80 ? "✅ Storage usage is healthy" : storagePercent < 95 ? "⚠️ Storage getting full" : "🔴 Storage almost full"}
              </p>
            </CardContent>
          </Card>

          {/* Change Password Card */}
          <Card className="border-border/60 shadow-sm mb-6">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-primary" />
                Change Password
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleChangePassword} className="space-y-3">
                <Input
                  type="password"
                  placeholder="New password (min 6 chars)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={6}
                  required
                />
                <Input
                  type="password"
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={6}
                  required
                />
                <Button type="submit" size="sm" disabled={changingPassword || !newPassword || !confirmPassword}>
                  <KeyRound className="w-4 h-4 mr-1" />
                  {changingPassword ? "Updating..." : "Update Password"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* File & Users Tabs */}
          <Card className="border-border/60 shadow-sm">
            <Tabs defaultValue={canManageUsers ? "users" : "private"} className="w-full">
              <CardHeader className="pb-0">
                <TabsList className="w-full justify-start bg-muted/40 p-1 flex-wrap h-auto gap-1">
                  {canManageUsers && (
                    <TabsTrigger value="users" className="gap-1.5 text-xs data-[state=active]:bg-card">
                      <Users className="w-3.5 h-3.5" />
                      Manage Users ({members.length})
                    </TabsTrigger>
                  )}
                  <TabsTrigger value="uploads" className="gap-1.5 text-xs data-[state=active]:bg-card">
                    <Upload className="w-3.5 h-3.5" />
                    Uploaded ({uploadedFiles.length})
                  </TabsTrigger>
                  <TabsTrigger value="private" className="gap-1.5 text-xs data-[state=active]:bg-card">
                    <FolderLock className="w-3.5 h-3.5" />
                    Private Folder ({privateFiles.length})
                  </TabsTrigger>
                  {canManageUsers && (
                    <TabsTrigger value="saved" className="gap-1.5 text-xs data-[state=active]:bg-card">
                      <Archive className="w-3.5 h-3.5" />
                      Archived ({savedFiles.length})
                    </TabsTrigger>
                  )}
                </TabsList>
              </CardHeader>
              <CardContent className="pt-4">
                {/* Manage Users Tab */}
                {canManageUsers && (
                  <TabsContent value="users" className="mt-0">
                    {loadingMembers ? (
                      <div className="py-12 text-center text-sm text-muted-foreground animate-pulse">Loading users...</div>
                    ) : members.length === 0 ? (
                      <EmptyState icon={Users} message="No users found" />
                    ) : (
                      <div className="space-y-2">
                        {members.map((m) => {
                          const isMe = m.user_id === user?.id;
                          return (
                            <div
                              key={m.user_id}
                              className="flex items-center gap-3 p-3 rounded-xl bg-muted/40 border border-border/40"
                            >
                              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center text-sm font-bold text-primary shrink-0">
                                {m.username[0]?.toUpperCase() ?? "?"}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-medium text-foreground truncate">{m.username}</span>
                                  {isMe && (
                                    <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">You</span>
                                  )}
                                </div>
                                <div className="mt-1">{memberRoleBadge(m.role)}</div>
                              </div>
                              {!isMe && (
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {m.role === "student" && (
                                    <>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-7 text-[11px] gap-1 border-sky-500/30 text-sky-600 hover:bg-sky-500/10"
                                        onClick={() => changeRole(m.user_id, "student", "moderator")}
                                      >
                                        <ArrowUpCircle className="w-3 h-3" />
                                        Moderator
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-7 text-[11px] gap-1 border-purple-500/30 text-purple-600 hover:bg-purple-500/10"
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
                                        className="h-7 text-[11px] gap-1 border-purple-500/30 text-purple-600 hover:bg-purple-500/10"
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
                                        className="h-7 text-[11px] gap-1 border-sky-500/30 text-sky-600 hover:bg-sky-500/10"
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
                    )}
                  </TabsContent>
                )}

                {/* Uploads Tab */}
                <TabsContent value="uploads" className="mt-0">
                  {uploadedFiles.length === 0 ? (
                    <EmptyState icon={Upload} message="No files uploaded yet" />
                  ) : (
                    <div className="space-y-2">
                      {uploadedFiles.map((f) => (
                        <FileRow key={f.id} file={f} />
                      ))}
                    </div>
                  )}
                </TabsContent>

                {/* Private Folder Tab */}
                <TabsContent value="private" className="mt-0">
                  {privateFiles.length === 0 ? (
                    <EmptyState icon={FolderLock} message="Your private folder is empty. Save files from the Archive!" />
                  ) : (
                    <div className="space-y-2">
                      {privateFiles.map((f) => {
                        const Icon = fileIcon(f.file_type);
                        return (
                          <div key={f.id} className="flex items-center gap-3 p-3 rounded-xl bg-muted/40 hover:bg-muted/70 border border-border/40 hover:border-border transition-all group">
                            <FilePreview
                              url={f.file_url}
                              name={f.file_name}
                              type={f.file_type}
                              trigger={
                                <div className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
                                  <div className="w-10 h-10 rounded-lg bg-primary/8 flex items-center justify-center shrink-0">
                                    <Icon className="w-5 h-5 text-primary/70" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-sm font-medium text-foreground truncate">{f.file_name}</p>
                                    <p className="text-[11px] text-muted-foreground">
                                      {format(new Date(f.created_at), "MMM d, yyyy")}
                                      {f.file_size ? ` · ${formatFileSize(f.file_size)}` : ""}
                                    </p>
                                  </div>
                                </div>
                              }
                            />
                            <div className="flex items-center gap-2 shrink-0">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-primary"
                                onClick={() => window.open(f.file_url, "_blank")}
                              >
                                <Download className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                onClick={() => deletePrivateFile(f.id)}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </TabsContent>

                {/* Saved Tab */}
                <TabsContent value="saved" className="mt-0">
                  {savedFiles.length === 0 ? (
                    <EmptyState icon={Archive} message="No files archived yet" />
                  ) : (
                    <div className="space-y-2">
                      {savedFiles.map((f) => (
                        <FileRow key={f.id} file={f} />
                      ))}
                    </div>
                  )}
                </TabsContent>
              </CardContent>
            </Tabs>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
