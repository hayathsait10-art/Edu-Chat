import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Download, Eye, FileText, Music, Video, File as FileIcon, Image, Table, Presentation, Archive } from "lucide-react";

interface FilePreviewProps {
  url: string;
  name: string;
  type: string;
  trigger?: React.ReactNode;
}

function getFileIcon(type: string, name: string) {
  if (type.includes("audio") || type.includes("mp3") || type.includes("wav") || type.includes("ogg")) return Music;
  if (type.includes("video") || type.includes("mp4") || type.includes("webm") || type.includes("quicktime")) return Video;
  if (type.includes("image")) return Image;
  if (type.includes("spreadsheet") || type.includes("excel") || type.includes("csv")) return Table;
  if (type.includes("presentation") || type.includes("powerpoint")) return Presentation;
  if (type.includes("zip") || type.includes("rar") || type.includes("7z")) return Archive;
  if (type.includes("pdf") || type.includes("doc") || type.includes("txt")) return FileText;
  return FileIcon;
}

export function FilePreview({ url, name, type, trigger }: FilePreviewProps) {
  const [open, setOpen] = useState(false);

  const isPdf = type.includes("pdf");
  const isAudio = type.includes("audio") || type.includes("mp3") || type.includes("wav") || type.includes("ogg");
  const isVideo = type.includes("video") || type.includes("mp4") || type.includes("webm") || type.includes("quicktime");
  const isImage = type.includes("image");
  const canPreview = isPdf || isAudio || isVideo || isImage;

  const Icon = getFileIcon(type, name);

  if (!canPreview) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 p-3 rounded-lg bg-muted hover:bg-muted/80 transition-colors group">
        <Icon className="w-5 h-5 text-muted-foreground" />
        <span className="text-sm flex-1 truncate">{name}</span>
        <Download className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
      </a>
    );
  }

  return (
    <>
      {trigger ? (
        <div onClick={() => setOpen(true)} className="cursor-pointer">
          {trigger}
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 p-3 rounded-lg bg-muted hover:bg-muted/80 transition-colors group w-full text-left"
        >
          <Icon className="w-5 h-5 text-muted-foreground" />
          <span className="text-sm flex-1 truncate">{name}</span>
          <Eye className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
        </button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm">
              <Icon className="w-4 h-4" />
              {name}
            </DialogTitle>
          </DialogHeader>
          <div className="mt-2">
            {isPdf && (
              <iframe src={url} className="w-full h-[70vh] rounded-lg border border-border" title={name} />
            )}
            {isAudio && (
              <div className="flex flex-col items-center gap-4 py-8">
                <Music className="w-16 h-16 text-muted-foreground" />
                <audio controls className="w-full max-w-md">
                  <source src={url} type={type} />
                  Your browser does not support audio playback.
                </audio>
              </div>
            )}
            {isVideo && (
              <video controls className="w-full rounded-lg max-h-[70vh]">
                <source src={url} type={type} />
                Your browser does not support video playback.
              </video>
            )}
            {isImage && (
              <div className="flex items-center justify-center">
                <img src={url} alt={name} className="max-w-full max-h-[70vh] rounded-lg object-contain" />
              </div>
            )}
          </div>
          <div className="flex justify-end mt-2">
            <a href={url} target="_blank" rel="noopener noreferrer">
              <Button variant="outline" size="sm">
                <Download className="w-4 h-4 mr-2" />
                Download
              </Button>
            </a>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
