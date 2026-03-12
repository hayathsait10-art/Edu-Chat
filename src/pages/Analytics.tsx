import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ClassroomSelector } from "@/components/ClassroomSelector";
import { BarChart3, Users, Upload, MessageSquare } from "lucide-react";
import { format, subDays } from "date-fns";

interface StudentActivity {
  username: string;
  messageCount: number;
}

interface DailyActivity {
  date: string;
  count: number;
}

interface FileStats {
  type: string;
  count: number;
}

export default function Analytics() {
  const { role } = useAuth();
  const [classroomId, setClassroomId] = useState<string | null>(null);
  const [activeStudents, setActiveStudents] = useState<StudentActivity[]>([]);
  const [dailyActivity, setDailyActivity] = useState<DailyActivity[]>([]);
  const [fileStats, setFileStats] = useState<FileStats[]>([]);
  const [totalMessages, setTotalMessages] = useState(0);
  const [totalFiles, setTotalFiles] = useState(0);
  const [totalUsers, setTotalUsers] = useState(0);

  useEffect(() => {
    if (!classroomId) return;

    const loadAnalytics = async () => {
      // Total users
      const { count: userCount } = await supabase.from("profiles").select("*", { count: "exact", head: true });
      setTotalUsers(userCount ?? 0);

      // Messages for this classroom (archived)
      const { data: archiveData } = await supabase
        .from("archives")
        .select("*")
        .eq("classroom_id", classroomId);
      
      // Get messages count from archives
      let msgTotal = 0;
      archiveData?.forEach((a) => {
        if (a.chat_text) {
          msgTotal += a.chat_text.split("\n").filter((l) => l.trim()).length;
        }
      });

      // Current live messages
      const { count: liveMsgCount } = await supabase
        .from("messages")
        .select("*", { count: "exact", head: true })
        .eq("classroom_id", classroomId);
      setTotalMessages(msgTotal + (liveMsgCount ?? 0));

      // File stats
      const { data: filesData } = await supabase
        .from("archive_files")
        .select("file_type")
        .eq("classroom_id", classroomId);

      if (filesData) {
        setTotalFiles(filesData.length);
        const typeCount = new Map<string, number>();
        filesData.forEach((f) => {
          const t = f.file_type.includes("pdf") ? "PDF" :
            f.file_type.includes("audio") ? "Audio" :
            f.file_type.includes("video") ? "Video" :
            f.file_type.includes("doc") ? "Document" : "Other";
          typeCount.set(t, (typeCount.get(t) ?? 0) + 1);
        });
        setFileStats(Array.from(typeCount.entries()).map(([type, count]) => ({ type, count })));
      }

      // Most active students (from live messages)
      const { data: msgData } = await supabase
        .from("messages")
        .select("user_id")
        .eq("classroom_id", classroomId);

      if (msgData) {
        const countMap = new Map<string, number>();
        msgData.forEach((m) => countMap.set(m.user_id, (countMap.get(m.user_id) ?? 0) + 1));

        const userIds = [...countMap.keys()];
        if (userIds.length > 0) {
          const { data: profiles } = await supabase.from("profiles").select("user_id, username").in("user_id", userIds);
          const profileMap = new Map(profiles?.map((p) => [p.user_id, p.username]) ?? []);

          const students = Array.from(countMap.entries())
            .map(([uid, count]) => ({ username: profileMap.get(uid) ?? "Unknown", messageCount: count }))
            .sort((a, b) => b.messageCount - a.messageCount)
            .slice(0, 10);
          setActiveStudents(students);
        }
      }

      // Daily activity (last 7 days from archives)
      const last7 = Array.from({ length: 7 }, (_, i) => format(subDays(new Date(), i), "yyyy-MM-dd")).reverse();
      const daily = last7.map((date) => {
        const archive = archiveData?.find((a) => a.archive_date === date);
        const lines = archive?.chat_text?.split("\n").filter((l) => l.trim()).length ?? 0;
        return { date: format(new Date(date), "MMM d"), count: lines };
      });
      setDailyActivity(daily);
    };

    loadAnalytics();
  }, [classroomId]);

  if (role !== "teacher") {
    return (
      <AppLayout>
        <div className="flex-1 flex items-center justify-center text-muted-foreground">
          <p>Analytics is only available for teachers.</p>
        </div>
      </AppLayout>
    );
  }

  const maxDaily = Math.max(...dailyActivity.map((d) => d.count), 1);

  return (
    <AppLayout>
      <header className="h-14 border-b border-border flex items-center gap-3 px-6 shrink-0 bg-card">
        <BarChart3 className="w-4 h-4 text-muted-foreground" />
        <h2 className="text-sm font-semibold text-card-foreground">Analytics</h2>
        <ClassroomSelector value={classroomId} onChange={setClassroomId} className="w-36 h-8 text-xs" />
      </header>

      <div className="flex-1 overflow-y-auto chat-scrollbar p-6">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <Users className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{totalUsers}</p>
                    <p className="text-xs text-muted-foreground">Total Users</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <MessageSquare className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{totalMessages}</p>
                    <p className="text-xs text-muted-foreground">Total Messages</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <Upload className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{totalFiles}</p>
                    <p className="text-xs text-muted-foreground">Archived Files</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Daily Activity Chart */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Chat Activity (Last 7 Days)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-end gap-2 h-40">
                {dailyActivity.map((d) => (
                  <div key={d.date} className="flex-1 flex flex-col items-center gap-1">
                    <span className="text-[10px] text-muted-foreground">{d.count}</span>
                    <div
                      className="w-full bg-primary/80 rounded-t-sm min-h-[4px] transition-all"
                      style={{ height: `${(d.count / maxDaily) * 120}px` }}
                    />
                    <span className="text-[10px] text-muted-foreground">{d.date}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Most Active Students */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Most Active Students (Today)</CardTitle>
              </CardHeader>
              <CardContent>
                {activeStudents.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No activity today.</p>
                ) : (
                  <div className="space-y-2">
                    {activeStudents.map((s, i) => (
                      <div key={s.username} className="flex items-center gap-3">
                        <span className="text-xs text-muted-foreground w-4">{i + 1}.</span>
                        <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-[10px] font-medium">
                          {s.username[0]?.toUpperCase()}
                        </div>
                        <span className="text-sm flex-1 truncate">{s.username}</span>
                        <span className="text-xs text-muted-foreground">{s.messageCount} msgs</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* File Upload Stats */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">File Upload Statistics</CardTitle>
              </CardHeader>
              <CardContent>
                {fileStats.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No files uploaded yet.</p>
                ) : (
                  <div className="space-y-3">
                    {fileStats.map((f) => (
                      <div key={f.type} className="flex items-center gap-3">
                        <span className="text-sm w-20">{f.type}</span>
                        <div className="flex-1 bg-muted rounded-full h-2">
                          <div
                            className="bg-primary rounded-full h-2 transition-all"
                            style={{ width: `${(f.count / totalFiles) * 100}%` }}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground w-6 text-right">{f.count}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
