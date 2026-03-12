import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import { ClassroomSelector } from "@/components/ClassroomSelector";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Megaphone, Plus, Trash2, Calendar, BookOpen } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { format } from "date-fns";

interface Announcement {
  id: string;
  classroom_id: string | null;
  user_id: string;
  title: string;
  content: string;
  type: string;
  created_at: string;
  username?: string;
}

const typeBadge: Record<string, string> = {
  notice: "bg-primary/10 text-primary border-primary/20",
  exam: "bg-destructive/10 text-destructive border-destructive/20",
  deadline: "bg-accent/10 text-accent-foreground border-accent/20",
};

export default function Announcements() {
  const { user, role } = useAuth();
  const { toast } = useToast();
  const [classroomId, setClassroomId] = useState<string | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [type, setType] = useState("notice");
  const [submitting, setSubmitting] = useState(false);

  const loadAnnouncements = async () => {
    if (!classroomId) return;
    const { data } = await supabase
      .from("announcements")
      .select("*")
      .eq("classroom_id", classroomId)
      .order("created_at", { ascending: false });

    if (data) {
      const userIds = [...new Set(data.map((a) => a.user_id))];
      const { data: profiles } = await supabase.from("profiles").select("user_id, username").in("user_id", userIds);
      const profileMap = new Map(profiles?.map((p) => [p.user_id, p.username]) ?? []);
      setAnnouncements(data.map((a) => ({ ...a, username: profileMap.get(a.user_id) ?? "Unknown" })));
    }
  };

  useEffect(() => { loadAnnouncements(); }, [classroomId]);

  useEffect(() => {
    const channel = supabase
      .channel("announcements-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "announcements" }, () => loadAnnouncements())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [classroomId]);

  const postAnnouncement = async () => {
    if (!title.trim() || !content.trim() || !user || !classroomId) return;
    setSubmitting(true);

    const { error } = await supabase.from("announcements").insert({
      classroom_id: classroomId,
      user_id: user.id,
      title: title.trim(),
      content: content.trim(),
      type,
    });

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      // Broadcast notification to all users
      const { data: allProfiles } = await supabase.from("profiles").select("user_id");
      if (allProfiles) {
        const notifs = allProfiles
          .filter((p) => p.user_id !== user.id)
          .map((p) => ({
            user_id: p.user_id,
            type: "announcement",
            message: `📢 New announcement: ${title.trim()}`,
          }));
        if (notifs.length > 0) await supabase.from("notifications").insert(notifs);
      }

      setTitle("");
      setContent("");
      setType("notice");
      setShowForm(false);
      toast({ title: "Posted!", description: "Announcement published." });
    }
    setSubmitting(false);
  };

  const deleteAnnouncement = async (id: string) => {
    await supabase.from("announcements").delete().eq("id", id);
    loadAnnouncements();
  };

  const isTeacher = role === "teacher" || role === "moderator";

  return (
    <AppLayout>
      <header className="h-14 border-b border-border flex items-center justify-between px-6 shrink-0 bg-card">
        <div className="flex items-center gap-3">
          <Megaphone className="w-4 h-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold text-card-foreground">Announcements</h2>
          <ClassroomSelector value={classroomId} onChange={setClassroomId} className="w-36 h-8 text-xs" />
        </div>
        {isTeacher && (
          <Button size="sm" onClick={() => setShowForm(true)}>
            <Plus className="w-4 h-4 mr-1" />
            New
          </Button>
        )}
      </header>

      <div className="flex-1 overflow-y-auto chat-scrollbar p-6">
        <div className="max-w-2xl mx-auto space-y-4">
          {announcements.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
              <Megaphone className="w-12 h-12 mb-3 opacity-30" />
              <p className="text-sm">No announcements yet for this classroom.</p>
            </div>
          )}
          {announcements.map((a) => (
            <Card key={a.id} className="animate-fade-in">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-base">{a.title}</CardTitle>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${typeBadge[a.type] ?? typeBadge.notice}`}>
                        {a.type === "exam" ? "📝 Exam" : a.type === "deadline" ? "⏰ Deadline" : "📌 Notice"}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {a.username} · {format(new Date(a.created_at), "MMM d, h:mm a")}
                      </span>
                    </div>
                  </div>
                  {isTeacher && (
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => deleteAnnouncement(a.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm whitespace-pre-wrap">{a.content}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* New announcement dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Announcement</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Select value={type} onValueChange={setType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="notice">📌 Notice</SelectItem>
                <SelectItem value="exam">📝 Exam Date</SelectItem>
                <SelectItem value="deadline">⏰ Deadline</SelectItem>
              </SelectContent>
            </Select>
            <Input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
            <Textarea placeholder="Details..." value={content} onChange={(e) => setContent(e.target.value)} rows={4} maxLength={2000} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button onClick={postAnnouncement} disabled={submitting || !title.trim() || !content.trim()}>
              {submitting ? "Posting..." : "Post"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
