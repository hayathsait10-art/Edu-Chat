import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import { ClassroomSelector } from "@/components/ClassroomSelector";
import { FilePreview } from "@/components/FilePreview";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar, FileText, File, Search, Download, Upload, Star, StarOff, FolderPlus, Check, FolderLock, MessageSquareText } from "lucide-react";
import { format, parseISO } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import libraryBg from "@/assets/library-bg.jpg";

interface Archive {
  id: string;
  archive_date: string;
  chat_text: string | null;
  classroom_id: string | null;
  created_at: string;
}

interface ArchiveFile {
  id: string;
  archive_date: string;
  file_url: string;
  file_name: string;
  file_type: string;
  file_size: number | null;
  download_count: number;
  classroom_id: string | null;
  is_important: boolean;
}

interface ChatRecord {
  id: string;
  record_date: string;
  classroom_id: string | null;
  file_url: string;
  file_name: string;
  message_count: number;
  created_at: string;
}

function formatFileSize(bytes: number | null): string {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ArchivePage() {
  const { user, role } = useAuth();
  const { toast } = useToast();
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [savingId, setSavingId] = useState<string | null>(null);
  const [classroomId, setClassroomId] = useState<string | null>(null);
  const [archives, setArchives] = useState<Archive[]>([]);
  const [files, setFiles] = useState<ArchiveFile[]>([]);
  const [chatRecords, setChatRecords] = useState<ChatRecord[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchKeyword, setSearchKeyword] = useState("");
  const [searchDate, setSearchDate] = useState("");
  const [fileTypeFilter, setFileTypeFilter] = useState("all");
  const [activeTab, setActiveTab] = useState("files");

  const canManage = role === "teacher" || role === "moderator";

  // Load user's saved private file source IDs
  useEffect(() => {
    if (!user) return;
    supabase.from("private_files").select("source_file_id").eq("user_id", user.id).then(({ data }) => {
      if (data) setSavedIds(new Set(data.map((d) => d.source_file_id).filter(Boolean) as string[]));
    });
  }, [user]);

  useEffect(() => {
    if (!classroomId) return;
    setLoading(true);
    const load = async () => {
      const [archRes, fileRes] = await Promise.all([
        supabase.from("archives").select("*").eq("classroom_id", classroomId).order("archive_date", { ascending: false }),
        supabase.from("archive_files").select("*").eq("classroom_id", classroomId).order("archive_date", { ascending: false }),
      ]);
      if (archRes.data) setArchives(archRes.data);
      if (fileRes.data) setFiles(fileRes.data as ArchiveFile[]);

      if (canManage) {
        const { data } = await supabase.from("chat_records").select("*").eq("classroom_id", classroomId).order("record_date", { ascending: false });
        if (data) setChatRecords(data as ChatRecord[]);
      }
      setLoading(false);
    };
    load();
  }, [classroomId, canManage]);

  const saveToPrivate = async (file: ArchiveFile) => {
    if (!user) return;
    setSavingId(file.id);
    const { error } = await supabase.from("private_files").insert({
      user_id: user.id,
      file_url: file.file_url,
      file_name: file.file_name,
      file_type: file.file_type,
      file_size: file.file_size,
      source_file_id: file.id,
    } as any);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      setSavedIds((prev) => new Set(prev).add(file.id));
      toast({ title: "Saved!", description: `${file.file_name} added to your private folder.` });
    }
    setSavingId(null);
  };

  const toggleImportant = async (fileId: string, current: boolean) => {
    await supabase.from("archive_files").update({ is_important: !current } as any).eq("id", fileId);
    setFiles((prev) => prev.map((f) => f.id === fileId ? { ...f, is_important: !current } : f));
  };

  const filteredArchives = archives.filter((a) => {
    if (searchDate && a.archive_date !== searchDate) return false;
    if (searchKeyword && !a.chat_text?.toLowerCase().includes(searchKeyword.toLowerCase())) return false;
    return true;
  });

  const filteredFiles = files.filter((f) => {
    if (searchDate && f.archive_date !== searchDate) return false;
    if (searchKeyword && !f.file_name.toLowerCase().includes(searchKeyword.toLowerCase())) return false;
    if (fileTypeFilter !== "all") {
      if (fileTypeFilter === "pdf" && !f.file_type.includes("pdf")) return false;
      if (fileTypeFilter === "audio" && !f.file_type.includes("audio")) return false;
      if (fileTypeFilter === "video" && !f.file_type.includes("video")) return false;
      if (fileTypeFilter === "image" && !f.file_type.includes("image")) return false;
      if (fileTypeFilter === "document" && !f.file_type.includes("doc") && !f.file_type.includes("text") && !f.file_type.includes("csv") && !f.file_type.includes("spreadsheet") && !f.file_type.includes("presentation")) return false;
    }
    return true;
  });

  const filteredChatRecords = chatRecords.filter((r) => {
    if (searchDate && r.record_date !== searchDate) return false;
    if (searchKeyword && !r.file_name.toLowerCase().includes(searchKeyword.toLowerCase())) return false;
    return true;
  });

  const allDates = [
    ...new Set([
      ...filteredArchives.map((a) => a.archive_date),
      ...filteredFiles.map((f) => f.archive_date),
    ]),
  ].sort((a, b) => b.localeCompare(a));

  const currentArchive = filteredArchives.find((a) => a.archive_date === selectedDate);
  const currentFiles = filteredFiles
    .filter((f) => f.archive_date === selectedDate)
    .sort((a, b) => (b.is_important ? 1 : 0) - (a.is_important ? 1 : 0));

  const recentUploads = [...files].sort((a, b) => b.archive_date.localeCompare(a.archive_date)).slice(0, 5);

  const handleDownload = async (fileId: string, url: string) => {
    await supabase.rpc("increment_download_count", { file_id: fileId });
    window.open(url, "_blank");
    if (classroomId) {
      const { data } = await supabase.from("archive_files").select("*").eq("classroom_id", classroomId).order("archive_date", { ascending: false });
      if (data) setFiles(data as ArchiveFile[]);
    }
  };

  return (
    <AppLayout>
      {/* Hero */}
      <div className="relative h-36 shrink-0 overflow-hidden">
        <img src={libraryBg} alt="" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-primary/85 to-primary/55" />
        <div className="relative z-10 flex items-center h-full px-6 gap-3">
          <Calendar className="w-6 h-6 text-primary-foreground/80" />
          <div>
            <h2 className="text-xl font-bold text-primary-foreground">Archive</h2>
            <p className="text-sm text-primary-foreground/70">Browse saved chats & files</p>
          </div>
          <div className="ml-auto">
            <ClassroomSelector value={classroomId} onChange={setClassroomId} className="w-36 h-8 text-xs" />
          </div>
        </div>
      </div>

      {/* Tabs for Files vs Chat Records */}
      {canManage ? (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
          <div className="border-b border-border bg-card px-6 pt-2 shrink-0">
            <TabsList className="h-9">
              <TabsTrigger value="files" className="text-xs gap-1.5">
                <File className="w-3.5 h-3.5" />
                Files & Chats
              </TabsTrigger>
              <TabsTrigger value="chat-records" className="text-xs gap-1.5">
                <FolderLock className="w-3.5 h-3.5" />
                Chat Records
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Search & filter bar */}
          <div className="border-b border-border bg-card px-6 py-2 flex items-center gap-3 shrink-0 flex-wrap">
            <Search className="w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by keyword..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              className="h-8 text-xs max-w-xs"
            />
            <Input
              type="date"
              value={searchDate}
              onChange={(e) => setSearchDate(e.target.value)}
              className="h-8 text-xs w-40"
            />
            {activeTab === "files" && (
              <Select value={fileTypeFilter} onValueChange={setFileTypeFilter}>
                <SelectTrigger className="h-8 text-xs w-32">
                  <SelectValue placeholder="File type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All types</SelectItem>
                  <SelectItem value="pdf">PDF</SelectItem>
                  <SelectItem value="audio">Audio</SelectItem>
                  <SelectItem value="video">Video</SelectItem>
                  <SelectItem value="image">Images</SelectItem>
                  <SelectItem value="document">Documents</SelectItem>
                </SelectContent>
              </Select>
            )}
            {(searchKeyword || searchDate || fileTypeFilter !== "all") && (
              <button onClick={() => { setSearchKeyword(""); setSearchDate(""); setFileTypeFilter("all"); }} className="text-xs text-primary hover:underline">
                Clear
              </button>
            )}
          </div>

          <TabsContent value="files" className="flex-1 flex overflow-hidden mt-0">
            <ArchiveFilesView
              loading={loading}
              allDates={allDates}
              filteredArchives={filteredArchives}
              filteredFiles={filteredFiles}
              selectedDate={selectedDate}
              setSelectedDate={setSelectedDate}
              currentArchive={currentArchive}
              currentFiles={currentFiles}
              recentUploads={recentUploads}
              canManage={canManage}
              savedIds={savedIds}
              savingId={savingId}
              searchKeyword={searchKeyword}
              searchDate={searchDate}
              toggleImportant={toggleImportant}
              saveToPrivate={saveToPrivate}
              handleDownload={handleDownload}
            />
          </TabsContent>

          <TabsContent value="chat-records" className="flex-1 flex flex-col overflow-hidden mt-0">
            <ChatRecordsView records={filteredChatRecords} loading={loading} />
          </TabsContent>
        </Tabs>
      ) : (
        <>
          {/* Search & filter bar for students */}
          <div className="border-b border-border bg-card px-6 py-2 flex items-center gap-3 shrink-0 flex-wrap">
            <Search className="w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by keyword..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              className="h-8 text-xs max-w-xs"
            />
            <Input
              type="date"
              value={searchDate}
              onChange={(e) => setSearchDate(e.target.value)}
              className="h-8 text-xs w-40"
            />
            <Select value={fileTypeFilter} onValueChange={setFileTypeFilter}>
              <SelectTrigger className="h-8 text-xs w-32">
                <SelectValue placeholder="File type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                <SelectItem value="pdf">PDF</SelectItem>
                <SelectItem value="audio">Audio</SelectItem>
                <SelectItem value="video">Video</SelectItem>
                <SelectItem value="image">Images</SelectItem>
                <SelectItem value="document">Documents</SelectItem>
              </SelectContent>
            </Select>
            {(searchKeyword || searchDate || fileTypeFilter !== "all") && (
              <button onClick={() => { setSearchKeyword(""); setSearchDate(""); setFileTypeFilter("all"); }} className="text-xs text-primary hover:underline">
                Clear
              </button>
            )}
          </div>

          <div className="flex-1 flex overflow-hidden">
            <ArchiveFilesView
              loading={loading}
              allDates={allDates}
              filteredArchives={filteredArchives}
              filteredFiles={filteredFiles}
              selectedDate={selectedDate}
              setSelectedDate={setSelectedDate}
              currentArchive={currentArchive}
              currentFiles={currentFiles}
              recentUploads={recentUploads}
              canManage={canManage}
              savedIds={savedIds}
              savingId={savingId}
              searchKeyword={searchKeyword}
              searchDate={searchDate}
              toggleImportant={toggleImportant}
              saveToPrivate={saveToPrivate}
              handleDownload={handleDownload}
            />
          </div>
        </>
      )}
    </AppLayout>
  );
}

/* ========== Archive Files View (shared) ========== */
interface ArchiveFilesViewProps {
  loading: boolean;
  allDates: string[];
  filteredArchives: Archive[];
  filteredFiles: ArchiveFile[];
  selectedDate: string | null;
  setSelectedDate: (d: string | null) => void;
  currentArchive: Archive | undefined;
  currentFiles: ArchiveFile[];
  recentUploads: ArchiveFile[];
  canManage: boolean;
  savedIds: Set<string>;
  savingId: string | null;
  searchKeyword: string;
  searchDate: string;
  toggleImportant: (id: string, current: boolean) => void;
  saveToPrivate: (f: ArchiveFile) => void;
  handleDownload: (id: string, url: string) => void;
}

function ArchiveFilesView({
  loading, allDates, filteredArchives, filteredFiles, selectedDate, setSelectedDate,
  currentArchive, currentFiles, recentUploads, canManage, savedIds, savingId,
  searchKeyword, searchDate, toggleImportant, saveToPrivate, handleDownload,
}: ArchiveFilesViewProps) {
  return (
    <>
      {/* Date list */}
      <div className="w-56 border-r border-border overflow-y-auto chat-scrollbar bg-muted/30 shrink-0">
        {recentUploads.length > 0 && !searchKeyword && !searchDate && (
          <div className="p-3 border-b border-border">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1 mb-2">
              <Upload className="w-3 h-3" /> Recent Uploads
            </span>
            {recentUploads.map((f) => (
              <div key={f.id} className="text-[11px] text-foreground truncate py-0.5 flex items-center gap-1">
                {f.is_important && <Star className="w-3 h-3 text-accent fill-accent shrink-0" />}
                <File className="w-3 h-3 text-muted-foreground shrink-0" />
                <span className="truncate">{f.file_name}</span>
              </div>
            ))}
          </div>
        )}
        {loading && <p className="p-4 text-sm text-muted-foreground">Loading...</p>}
        {allDates.map((date) => {
          const hasChat = filteredArchives.some((a) => a.archive_date === date);
          const dateFiles = filteredFiles.filter((f) => f.archive_date === date);
          const importantCount = dateFiles.filter((f) => f.is_important).length;
          return (
            <button
              key={date}
              onClick={() => setSelectedDate(date)}
              className={`w-full text-left px-4 py-3 border-b border-border text-sm transition-colors ${
                selectedDate === date
                  ? "bg-primary/10 text-primary font-medium"
                  : "hover:bg-muted text-foreground"
              }`}
            >
              <p className="font-medium">{format(parseISO(date), "MMM d, yyyy")}</p>
              <div className="flex gap-2 mt-1 flex-wrap">
                {hasChat && <Badge variant="secondary" className="text-[10px] px-1.5 py-0">Chat</Badge>}
                {dateFiles.length > 0 && <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{dateFiles.length} files</Badge>}
                {importantCount > 0 && (
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-accent/40 text-accent-foreground bg-accent/10">
                    <Star className="w-2.5 h-2.5 mr-0.5 fill-accent text-accent" />
                    {importantCount}
                  </Badge>
                )}
              </div>
            </button>
          );
        })}
        {!loading && allDates.length === 0 && (
          <p className="p-4 text-sm text-muted-foreground">
            {searchKeyword || searchDate ? "No results found." : "No archives yet."}
          </p>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto chat-scrollbar p-6">
        {!selectedDate ? (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
            <Calendar className="w-12 h-12 mb-3 opacity-30" />
            <p className="text-sm">Select a date to view the archive</p>
          </div>
        ) : (
          <div className="space-y-6 max-w-3xl animate-fade-in">
            <h3 className="text-lg font-semibold">
              {format(parseISO(selectedDate), "MMMM d, yyyy")}
            </h3>

            {currentArchive?.chat_text && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <FileText className="w-4 h-4" />
                    Saved Chat Log
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <pre className="whitespace-pre-wrap text-xs font-mono bg-muted rounded-lg p-4 max-h-96 overflow-y-auto chat-scrollbar text-foreground">
                    {currentArchive.chat_text}
                  </pre>
                </CardContent>
              </Card>
            )}

            {currentFiles.length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <File className="w-4 h-4" />
                    Saved Files ({currentFiles.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {currentFiles.map((f) => (
                      <div
                        key={f.id}
                        className={`flex items-center gap-3 p-3 rounded-lg transition-colors group ${
                          f.is_important
                            ? "bg-accent/10 border border-accent/30 hover:bg-accent/15"
                            : "bg-muted hover:bg-muted/80"
                        }`}
                      >
                        {f.is_important && (
                          <Star className="w-4 h-4 text-accent fill-accent shrink-0" />
                        )}
                        <FilePreview url={f.file_url} name={f.file_name} type={f.file_type} />
                        <div className="flex items-center gap-3 ml-auto shrink-0">
                          <span className="text-[10px] text-muted-foreground">{formatFileSize(f.file_size)}</span>
                          {canManage && (
                            <button
                              onClick={() => toggleImportant(f.id, f.is_important)}
                              className="text-muted-foreground hover:text-accent transition-colors"
                              title={f.is_important ? "Unmark important" : "Mark as important"}
                            >
                              {f.is_important ? (
                                <StarOff className="w-4 h-4" />
                              ) : (
                                <Star className="w-4 h-4" />
                              )}
                            </button>
                          )}
                          {savedIds.has(f.id) ? (
                            <span className="flex items-center gap-1 text-[10px] text-[hsl(var(--success))]">
                              <Check className="w-3 h-3" />
                              Saved
                            </span>
                          ) : (
                            <button
                              onClick={() => saveToPrivate(f)}
                              disabled={savingId === f.id}
                              className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-primary transition-colors disabled:opacity-50"
                              title="Save to private folder"
                            >
                              <FolderPlus className="w-3 h-3" />
                              Save
                            </button>
                          )}
                          <button
                            onClick={() => handleDownload(f.id, f.file_url)}
                            className="flex items-center gap-1 text-[10px] text-primary hover:underline"
                          >
                            <Download className="w-3 h-3" />
                            {f.download_count > 0 && <span>{f.download_count}</span>}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {!currentArchive?.chat_text && currentFiles.length === 0 && (
              <p className="text-sm text-muted-foreground">No content archived for this date.</p>
            )}
          </div>
        )}
      </div>
    </>
  );
}

/* ========== Chat Records View (moderator/teacher only) ========== */
function ChatRecordsView({ records, loading }: { records: ChatRecord[]; loading: boolean }) {
  return (
    <div className="flex-1 overflow-y-auto chat-scrollbar p-6">
      <div className="max-w-3xl space-y-4">
        <div className="flex items-center gap-2 mb-4">
          <FolderLock className="w-5 h-5 text-muted-foreground" />
          <div>
            <h3 className="text-lg font-semibold">Chat Records</h3>
            <p className="text-xs text-muted-foreground">Daily chat logs saved automatically at midnight. Visible to moderators and teachers only.</p>
          </div>
        </div>

        {loading && <p className="text-sm text-muted-foreground">Loading...</p>}

        {!loading && records.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <MessageSquareText className="w-12 h-12 mb-3 opacity-30" />
            <p className="text-sm">No chat records yet. Records are created automatically at midnight.</p>
          </div>
        )}

        <div className="space-y-2">
          {records.map((record) => (
            <Card key={record.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{record.file_name}</p>
                  <div className="flex items-center gap-3 mt-0.5">
                    <span className="text-[11px] text-muted-foreground">
                      {format(parseISO(record.record_date), "MMM d, yyyy")}
                    </span>
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                      {record.message_count} messages
                    </Badge>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="shrink-0 text-xs gap-1.5"
                  onClick={() => window.open(record.file_url, "_blank")}
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
