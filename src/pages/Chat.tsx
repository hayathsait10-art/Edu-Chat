import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import { ClassroomSelector } from "@/components/ClassroomSelector";
import { FilePreview } from "@/components/FilePreview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Send, Paperclip, Save, Pin, Reply, X, Download, AlertTriangle, FileDown, Megaphone, Archive, Trash2 } from "lucide-react";
import { format, differenceInSeconds } from "date-fns";

interface Message {
  id: string;
  user_id: string;
  content: string;
  file_url: string | null;
  file_name: string | null;
  file_type: string | null;
  file_size: number | null;
  classroom_id: string | null;
  created_at: string;
  is_pinned: boolean;
  parent_message_id: string | null;
  username?: string;
  role?: string;
}

const ALLOWED_TYPES = [
  "audio/mpeg", "audio/mp3", "audio/wav", "audio/ogg", "audio/aac", "audio/webm",
  "video/mp4", "video/webm", "video/ogg", "video/quicktime",
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/msword", "application/vnd.ms-excel", "application/vnd.ms-powerpoint",
  "text/plain", "text/csv",
  "image/jpeg", "image/png", "image/gif", "image/webp", "image/svg+xml",
  "application/zip", "application/x-rar-compressed", "application/x-7z-compressed",
];

function formatFileSize(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function Chat() {
  const { user, profile, role } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [classroomId, setClassroomId] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [now, setNow] = useState(Date.now());
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { toast } = useToast();

  // Update "now" every 10s for delete button visibility
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(interval);
  }, []);

  const loadMessages = useCallback(async () => {
    if (!classroomId) return;
    const { data } = await supabase
      .from("messages")
      .select("*")
      .eq("classroom_id", classroomId)
      .order("created_at", { ascending: true })
      .limit(500);

    if (data) {
      const userIds = [...new Set(data.map((m) => m.user_id))];
      const [profileRes, roleRes] = await Promise.all([
        supabase.from("profiles").select("user_id, username").in("user_id", userIds),
        supabase.from("user_roles").select("user_id, role").in("user_id", userIds),
      ]);

      const profileMap = new Map(profileRes.data?.map((p) => [p.user_id, p.username]) ?? []);
      const roleMap = new Map(roleRes.data?.map((r) => [r.user_id, r.role]) ?? []);
      setMessages(data.map((m) => ({
        ...m,
        username: profileMap.get(m.user_id) ?? "Unknown",
        role: roleMap.get(m.user_id) ?? "student",
      })));
    }
  }, [classroomId]);

  useEffect(() => { loadMessages(); }, [loadMessages]);

  // Realtime messages
  useEffect(() => {
    if (!classroomId) return;
    const channel = supabase
      .channel("live-chat")
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => {
        loadMessages();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [classroomId, loadMessages]);

  // Typing indicator via presence
  useEffect(() => {
    if (!classroomId || !user || !profile) return;

    const channel = supabase.channel(`typing:${classroomId}`, {
      config: { presence: { key: user.id } },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const typers: string[] = [];
        for (const [uid, presences] of Object.entries(state)) {
          if (uid === user.id) continue;
          const p = presences as any[];
          if (p.some((pr) => pr.typing)) {
            typers.push(p[0]?.username || "Someone");
          }
        }
        setTypingUsers(typers);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [classroomId, user, profile]);

  const broadcastTyping = () => {
    if (!classroomId || !user || !profile) return;
    const channel = supabase.channel(`typing:${classroomId}`, {
      config: { presence: { key: user.id } },
    });
    
    channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await channel.track({ typing: true, username: profile.username });
        
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(async () => {
          await channel.track({ typing: false, username: profile.username });
        }, 2000);
      }
    });
  };

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const pinnedMessages = messages.filter((m) => m.is_pinned);

  const togglePin = async (msgId: string, currentlyPinned: boolean) => {
    await supabase.from("messages").update({ is_pinned: !currentlyPinned }).eq("id", msgId);
    loadMessages();
  };

  const deleteMessage = async (msgId: string) => {
    const { error } = await supabase.from("messages").delete().eq("id", msgId);
    if (error) {
      toast({ title: "Delete failed", description: error.message, variant: "destructive" });
    } else {
      loadMessages();
    }
  };

  const canDeleteMessage = (msg: Message) => {
    if (msg.user_id !== user?.id) return false;
    const secondsAgo = differenceInSeconds(new Date(), new Date(msg.created_at));
    return secondsAgo <= 60;
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !file) return;
    if (!user || !classroomId) return;
    setSending(true);

    let fileUrl: string | null = null;
    let fileName: string | null = null;
    let fileType: string | null = null;
    let fileSize: number | null = null;

    if (file) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        toast({ title: "Invalid file type", description: "Allowed: mp3, mp4, pdf, docx, txt", variant: "destructive" });
        setSending(false);
        return;
      }
      if (file.size > 20 * 1024 * 1024) {
        toast({ title: "File too large", description: "Max 20MB", variant: "destructive" });
        setSending(false);
        return;
      }

      fileSize = file.size;
      setUploadProgress(0);
      const progressInterval = setInterval(() => {
        setUploadProgress((prev) => {
          if (prev === null || prev >= 90) return prev;
          return prev + Math.random() * 20;
        });
      }, 200);

      const path = `${format(new Date(), "yyyy-MM-dd")}/${Date.now()}_${file.name}`;
      const { error: uploadError } = await supabase.storage.from("chat-files").upload(path, file);
      
      clearInterval(progressInterval);
      
      if (uploadError) {
        setUploadProgress(null);
        toast({ title: "Upload failed", description: uploadError.message, variant: "destructive" });
        setSending(false);
        return;
      }
      
      setUploadProgress(100);
      setTimeout(() => setUploadProgress(null), 500);

      const { data: urlData } = supabase.storage.from("chat-files").getPublicUrl(path);
      fileUrl = urlData.publicUrl;
      fileName = file.name;
      fileType = file.type;

      const { data: allProfiles } = await supabase.from("profiles").select("user_id");
      if (allProfiles) {
        const notifs = allProfiles
          .filter((p) => p.user_id !== user.id)
          .map((p) => ({
            user_id: p.user_id,
            type: "file_upload",
            message: `📎 New file uploaded: ${file.name}`,
          }));
        if (notifs.length > 0) await supabase.from("notifications").insert(notifs);
      }
    }

    const { error } = await supabase.from("messages").insert({
      user_id: user.id,
      content: text.trim() || (fileName ? `Shared file: ${fileName}` : ""),
      file_url: fileUrl,
      file_name: fileName,
      file_type: fileType,
      file_size: fileSize,
      classroom_id: classroomId,
      parent_message_id: replyTo?.id ?? null,
    });

    if (error) {
      toast({ title: "Send failed", description: error.message, variant: "destructive" });
    } else {
      setText("");
      setFile(null);
      setReplyTo(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
    setSending(false);
  };

  const saveToArchive = async () => {
    if (!classroomId) return;
    setSaving(true);
    const today = format(new Date(), "yyyy-MM-dd");
    const chatText = messages
      .map((m) => `[${format(new Date(m.created_at), "hh:mm a")}] ${m.username} (${m.role}): ${m.content}`)
      .join("\n");

    const { error } = await supabase.from("archives").upsert({
      archive_date: today,
      chat_text: chatText,
      saved_by: user!.id,
      classroom_id: classroomId,
    }, { onConflict: "archive_date,classroom_id" });

    const filesWithUrl = messages.filter((m) => m.file_url);
    for (const msg of filesWithUrl) {
      await supabase.from("archive_files").insert({
        archive_date: today,
        file_url: msg.file_url!,
        file_name: msg.file_name!,
        file_type: msg.file_type!,
        file_size: msg.file_size,
        saved_by: user!.id,
        classroom_id: classroomId,
      });
    }

    const { data: allProfiles } = await supabase.from("profiles").select("user_id");
    if (allProfiles) {
      const notifs = allProfiles
        .filter((p) => p.user_id !== user!.id)
        .map((p) => ({
          user_id: p.user_id,
          type: "archive_saved",
          message: `🔔 New archive added for ${today}`,
        }));
      if (notifs.length > 0) await supabase.from("notifications").insert(notifs);
    }

    if (error) {
      toast({ title: "Save failed", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Archived!", description: `Chat saved for ${today}` });
    }
    setSaving(false);
  };

  const exportChat = () => {
    const chatText = messages
      .map((m) => `[${format(new Date(m.created_at), "hh:mm a")}] ${m.username} (${m.role}): ${m.content}`)
      .join("\n");
    const blob = new Blob([chatText], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chat-export-${format(new Date(), "yyyy-MM-dd")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const canSave = role === "teacher" || role === "moderator";
  const canPin = role === "teacher" || role === "moderator";
  const [dismissedPins, setDismissedPins] = useState<Set<string>>(new Set());

  const postFileToAnnouncement = async (msg: Message) => {
    if (!user || !classroomId || !msg.file_name) return;
    const { error } = await supabase.from("announcements").insert({
      classroom_id: classroomId,
      user_id: user.id,
      title: `📎 Shared File: ${msg.file_name}`,
      content: `File shared in chat: ${msg.file_name}\n\nDownload: ${msg.file_url}`,
      type: "notice",
    });
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Posted!", description: `File announced: ${msg.file_name}` });
    }
  };

  const saveFileToArchive = async (msg: Message) => {
    if (!user || !classroomId || !msg.file_url) return;
    const today = format(new Date(), "yyyy-MM-dd");
    const { error } = await supabase.from("archive_files").insert({
      archive_date: today,
      file_url: msg.file_url,
      file_name: msg.file_name!,
      file_type: msg.file_type!,
      file_size: msg.file_size,
      saved_by: user.id,
      classroom_id: classroomId,
    });
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Archived!", description: `${msg.file_name} saved to archive.` });
    }
  };

  const roleBadge: Record<string, string> = {
    teacher: "text-teacher",
    moderator: "text-moderator",
    student: "text-student",
  };

  const getParentMessage = (id: string | null) => id ? messages.find((m) => m.id === id) : null;

  return (
    <AppLayout>
      <header className="h-14 border-b border-border flex items-center justify-between px-6 shrink-0 bg-card">
        <div className="flex items-center gap-3">
          <div>
            <h2 className="text-sm font-semibold text-card-foreground">Live Chat</h2>
            <p className="text-xs text-muted-foreground">
              {messages.length} messages · Resets at midnight
            </p>
          </div>
          <ClassroomSelector value={classroomId} onChange={setClassroomId} className="w-36 h-8 text-xs" />
        </div>
        <div className="flex items-center gap-2">
          {canSave && (
            <>
              <Button variant="outline" size="sm" onClick={exportChat} disabled={messages.length === 0}>
                <FileDown className="w-4 h-4 mr-1" />
                Export
              </Button>
              <Button variant="outline" size="sm" onClick={saveToArchive} disabled={saving || messages.length === 0}>
                <Save className="w-4 h-4 mr-1" />
                {saving ? "Saving..." : "Archive"}
              </Button>
            </>
          )}
        </div>
      </header>

      {/* Daily chat warning */}
      <div className="bg-destructive/10 border-b border-destructive/20 px-6 py-1.5 flex items-center gap-2 shrink-0">
        <AlertTriangle className="w-3.5 h-3.5 text-destructive" />
        <span className="text-[11px] text-destructive font-medium">Daily chat messages are cleared at midnight. Save to archive to preserve them.</span>
      </div>

      {/* Pinned messages */}
      {pinnedMessages.filter((pm) => !dismissedPins.has(pm.id)).length > 0 && (
        <div className="bg-accent/10 border-b border-accent/20 px-6 py-2 shrink-0 space-y-1">
          <span className="text-[10px] font-semibold text-accent-foreground uppercase tracking-wider flex items-center gap-1">
            <Pin className="w-3 h-3" /> Pinned
          </span>
          {pinnedMessages.filter((pm) => !dismissedPins.has(pm.id)).map((pm) => (
            <div key={pm.id} className="text-xs text-foreground flex items-center gap-2">
              <span className={`font-medium ${roleBadge[pm.role ?? "student"]}`}>{pm.username}:</span>
              <span className="truncate">{pm.content}</span>
              {pm.file_url && (
                <a href={pm.file_url} target="_blank" rel="noreferrer" className="text-primary hover:underline shrink-0 text-[10px]">
                  📎 {pm.file_name}
                </a>
              )}
              <div className="flex items-center gap-1 ml-auto shrink-0">
                {canPin && (
                  <button onClick={() => togglePin(pm.id, true)} className="text-muted-foreground hover:text-foreground" title="Unpin">
                    <X className="w-3 h-3" />
                  </button>
                )}
                {!canPin && (
                  <button onClick={() => setDismissedPins((prev) => new Set(prev).add(pm.id))} className="text-muted-foreground hover:text-foreground" title="Dismiss">
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div ref={scrollRef} className="flex-1 overflow-y-auto chat-scrollbar p-4 space-y-3">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
            <MessageIcon className="w-12 h-12 mb-3 opacity-30" />
            <p className="text-sm">No messages yet today. Start the conversation!</p>
          </div>
        )}
        {messages.map((msg) => {
          const isOwn = msg.user_id === user?.id;
          const parentMsg = getParentMessage(msg.parent_message_id);
          const deletable = canDeleteMessage(msg);
          return (
            <div key={msg.id} className={`flex ${isOwn ? "justify-end" : "justify-start"} animate-slide-in group`}>
              <div className={`max-w-[70%] ${isOwn ? "items-end" : "items-start"}`}>
                {!isOwn && (
                  <span className="text-xs font-medium mb-1 block">
                    <span className={roleBadge[msg.role ?? "student"]}>{msg.username}</span>
                    <span className="text-muted-foreground ml-1">({msg.role})</span>
                  </span>
                )}
                {/* Reply reference */}
                {parentMsg && (
                  <div className="text-[10px] text-muted-foreground bg-muted/50 rounded px-2 py-1 mb-1 border-l-2 border-primary/40 truncate">
                    <Reply className="w-3 h-3 inline mr-1" />
                    <span className="font-medium">{parentMsg.username}:</span> {parentMsg.content}
                  </div>
                )}
                <div
                  className={`rounded-xl px-4 py-2.5 text-sm relative ${
                    isOwn
                      ? "bg-[hsl(var(--own-message))] text-[hsl(var(--own-message-foreground))] rounded-br-sm"
                      : "bg-card text-card-foreground border border-border rounded-bl-sm"
                  }`}
                >
                  <p>{msg.content}</p>
                  {msg.file_url && msg.file_name && msg.file_type && (
                    <div className="mt-2">
                      <FilePreview
                        url={msg.file_url}
                        name={msg.file_name}
                        type={msg.file_type}
                        trigger={
                          <span className={`flex items-center gap-2 text-xs cursor-pointer ${
                            isOwn ? "text-primary-foreground/80 hover:text-primary-foreground" : "text-primary hover:underline"
                          }`}>
                            📎 {msg.file_name}
                            {msg.file_size && <span className="opacity-70">({formatFileSize(msg.file_size)})</span>}
                          </span>
                        }
                      />
                    </div>
                  )}
                  {/* Action buttons */}
                  <div className={`absolute top-0 ${isOwn ? "-left-28" : "-right-28"} opacity-0 group-hover:opacity-100 transition-opacity flex gap-1`}>
                    <button onClick={() => setReplyTo(msg)} className="p-1 rounded bg-muted hover:bg-muted/80 text-muted-foreground" title="Reply">
                      <Reply className="w-3.5 h-3.5" />
                    </button>
                    {deletable && (
                      <button onClick={() => deleteMessage(msg.id)} className="p-1 rounded bg-destructive/10 hover:bg-destructive/20 text-destructive" title="Delete (within 60s)">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {canPin && (
                      <button onClick={() => togglePin(msg.id, msg.is_pinned)} className="p-1 rounded bg-muted hover:bg-muted/80 text-muted-foreground" title={msg.is_pinned ? "Unpin" : "Pin"}>
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {canSave && msg.file_url && (
                      <>
                        <button onClick={() => postFileToAnnouncement(msg)} className="p-1 rounded bg-muted hover:bg-muted/80 text-muted-foreground" title="Post to Announcements">
                          <Megaphone className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => saveFileToArchive(msg)} className="p-1 rounded bg-muted hover:bg-muted/80 text-muted-foreground" title="Save to Archive">
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <span className="text-[10px] text-muted-foreground mt-1 block">
                  {format(new Date(msg.created_at), "hh:mm a")}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <form onSubmit={sendMessage} className="border-t border-border bg-card p-4 shrink-0">
        {/* Typing indicator */}
        {typingUsers.length > 0 && (
          <div className="flex items-center gap-2 mb-2 text-xs text-muted-foreground animate-pulse">
            <div className="flex gap-0.5">
              <span className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
              <span className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
              <span className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
            </div>
            <span>
              {typingUsers.length === 1
                ? `${typingUsers[0]} is typing...`
                : `${typingUsers.join(", ")} are typing...`}
            </span>
          </div>
        )}
        {/* Reply indicator */}
        {replyTo && (
          <div className="flex items-center gap-2 mb-2 text-xs text-muted-foreground bg-muted rounded-lg px-3 py-2">
            <Reply className="w-3.5 h-3.5 text-primary" />
            <span className="truncate">Replying to <strong>{replyTo.username}</strong>: {replyTo.content}</span>
            <button type="button" onClick={() => setReplyTo(null)} className="ml-auto text-destructive hover:text-destructive/80">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {/* Upload progress */}
        {uploadProgress !== null && (
          <div className="mb-2">
            <Progress value={uploadProgress} className="h-1.5" />
            <span className="text-[10px] text-muted-foreground">{Math.round(uploadProgress)}% uploaded</span>
          </div>
        )}
        {file && uploadProgress === null && (
          <div className="flex items-center gap-2 mb-2 text-xs text-muted-foreground bg-muted rounded-lg px-3 py-2">
            <Paperclip className="w-3.5 h-3.5" />
            <span className="truncate">{file.name}</span>
            <span className="text-[10px] opacity-70">({formatFileSize(file.size)})</span>
            <button type="button" onClick={() => { setFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }} className="ml-auto text-destructive hover:text-destructive/80">✕</button>
          </div>
        )}
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp3,.wav,.ogg,.aac,.mp4,.webm,.mov,.pdf,.docx,.xlsx,.pptx,.doc,.xls,.ppt,.txt,.csv,.jpg,.jpeg,.png,.gif,.webp,.svg,.zip,.rar,.7z"
            className="hidden"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <Button type="button" variant="ghost" size="icon" onClick={() => fileInputRef.current?.click()} className="shrink-0 text-muted-foreground hover:text-foreground">
            <Paperclip className="w-5 h-5" />
          </Button>
          <Input
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              broadcastTyping();
            }}
            placeholder="Type a message..."
            className="flex-1"
            maxLength={2000}
          />
          <Button type="submit" size="icon" disabled={sending || (!text.trim() && !file)} className="shrink-0">
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </form>
    </AppLayout>
  );
}

function MessageIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 01.865-.501 48.172 48.172 0 003.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z" />
    </svg>
  );
}
