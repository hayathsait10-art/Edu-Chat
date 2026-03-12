import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MessageSquare, Archive, Upload, Users, Megaphone, Pin, Reply, Bell, Shield, Moon, HelpCircle } from "lucide-react";

const sections = [
  {
    icon: MessageSquare,
    title: "Live Chat",
    items: [
      "Send messages in real-time within your classroom channel.",
      "Messages are automatically cleared at midnight each day.",
      "Reply to specific messages by hovering and clicking the reply button.",
      "Teachers and Moderators can pin important messages to the top.",
    ],
  },
  {
    icon: Archive,
    title: "Chat Archive",
    items: [
      "Teachers and Moderators can save chat logs before they are cleared.",
      "Archived chats are organized by date and can be searched by keyword.",
      "Filter archives by date or search for specific file names.",
      "Export chat as a .txt file using the Export button.",
    ],
  },
  {
    icon: Upload,
    title: "File Sharing",
    items: [
      "Upload files up to 20MB: MP3, MP4, PDF, DOCX, and TXT.",
      "Preview PDFs, play audio and video directly in the browser.",
      "File size is shown before download.",
      "Download counts are tracked on archived files.",
    ],
  },
  {
    icon: Megaphone,
    title: "Announcements",
    items: [
      "Teachers can post important notices, exam dates, and deadlines.",
      "All users can view announcements, but only Teachers can create them.",
      "Announcements are tagged by type: Notice, Exam, or Deadline.",
    ],
  },
  {
    icon: Users,
    title: "Members & Roles",
    items: [
      "Three roles: Teacher (full control), Moderator (limited management), Student (basic access).",
      "Teachers can promote students to Moderator or demote them.",
      "New users are automatically assigned the Student role.",
    ],
  },
  {
    icon: Shield,
    title: "Permissions",
    items: [
      "Students: Send messages, view announcements, download files.",
      "Moderators: Save archives, delete messages, pin messages.",
      "Teachers: All permissions plus manage roles, post announcements, view analytics.",
    ],
  },
  {
    icon: Bell,
    title: "Notifications",
    items: [
      "Receive alerts when new files are uploaded, archives are saved, or announcements are posted.",
      "Click the bell icon to view and mark notifications as read.",
    ],
  },
  {
    icon: Moon,
    title: "Theme",
    items: [
      "Toggle between Light and Dark mode using the theme button in the sidebar.",
    ],
  },
];

export default function HelpGuide() {
  return (
    <AppLayout>
      <header className="h-14 border-b border-border flex items-center px-6 shrink-0 bg-card">
        <HelpCircle className="w-4 h-4 mr-2 text-muted-foreground" />
        <h2 className="text-sm font-semibold text-card-foreground">Help & Guide</h2>
      </header>

      <div className="flex-1 overflow-y-auto chat-scrollbar p-6">
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="mb-6">
            <h1 className="text-xl font-bold text-foreground mb-1">How to Use EduChat</h1>
            <p className="text-sm text-muted-foreground">A quick reference guide to all features available in the platform.</p>
          </div>

          {sections.map((section) => (
            <Card key={section.title}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <section.icon className="w-4 h-4 text-primary" />
                  {section.title}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1.5">
                  {section.items.map((item, i) => (
                    <li key={i} className="text-xs text-muted-foreground flex items-start gap-2">
                      <span className="text-primary mt-0.5">•</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
