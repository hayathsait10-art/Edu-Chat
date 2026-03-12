import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Get all classrooms
    const { data: classrooms } = await supabase.from("classrooms").select("id, name");

    const today = new Date().toISOString().split("T")[0];
    const results: string[] = [];

    for (const classroom of classrooms ?? []) {
      // Fetch all messages for this classroom
      const { data: messages } = await supabase
        .from("messages")
        .select("*")
        .eq("classroom_id", classroom.id)
        .order("created_at", { ascending: true });

      if (!messages || messages.length === 0) {
        results.push(`${classroom.name}: no messages`);
        continue;
      }

      // Fetch profiles and roles for all users in messages
      const userIds = [...new Set(messages.map((m) => m.user_id))];
      const [profileRes, roleRes] = await Promise.all([
        supabase.from("profiles").select("user_id, username").in("user_id", userIds),
        supabase.from("user_roles").select("user_id, role").in("user_id", userIds),
      ]);

      const profileMap = new Map(profileRes.data?.map((p: any) => [p.user_id, p.username]) ?? []);
      const roleMap = new Map(roleRes.data?.map((r: any) => [r.user_id, r.role]) ?? []);

      // Build parent message lookup for replies
      const msgMap = new Map(messages.map((m) => [m.id, m]));

      // Build text file content
      const lines: string[] = [];
      lines.push(`=== Chat Record: ${classroom.name} ===`);
      lines.push(`Date: ${today}`);
      lines.push(`Total Messages: ${messages.length}`);
      lines.push(`${"=".repeat(50)}`);
      lines.push("");

      for (const msg of messages) {
        const username = profileMap.get(msg.user_id) ?? "Unknown";
        const role = roleMap.get(msg.user_id) ?? "student";
        const time = new Date(msg.created_at).toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        });

        // Show reply context if applicable
        if (msg.parent_message_id) {
          const parent = msgMap.get(msg.parent_message_id);
          if (parent) {
            const parentUsername = profileMap.get(parent.user_id) ?? "Unknown";
            lines.push(`  ↳ Replying to ${parentUsername}: "${parent.content}"`);
          }
        }

        let line = `[${time}] ${username} (${role}): ${msg.content}`;
        if (msg.file_name) {
          line += ` [📎 File: ${msg.file_name}]`;
        }
        lines.push(line);
      }

      const textContent = lines.join("\n");
      const fileName = `${today}_${classroom.name.replace(/\s+/g, "-")}.txt`;
      const filePath = `${today}/${fileName}`;

      // Upload text file to chat-records bucket
      const { error: uploadError } = await supabase.storage
        .from("chat-records")
        .upload(filePath, new Blob([textContent], { type: "text/plain" }), {
          contentType: "text/plain",
          upsert: true,
        });

      if (uploadError) {
        results.push(`${classroom.name}: upload error - ${uploadError.message}`);
        continue;
      }

      const { data: urlData } = supabase.storage.from("chat-records").getPublicUrl(filePath);

      // Insert record into chat_records table
      await supabase.from("chat_records").upsert(
        {
          record_date: today,
          classroom_id: classroom.id,
          file_url: urlData.publicUrl,
          file_name: fileName,
          message_count: messages.length,
        },
        { onConflict: "record_date,classroom_id" }
      );

      results.push(`${classroom.name}: saved ${messages.length} messages`);
    }

    // Delete all messages (daily cleanup)
    const { error } = await supabase.from("messages").delete().neq("id", "00000000-0000-0000-0000-000000000000");

    if (error) {
      return new Response(JSON.stringify({ error: error.message, results }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ success: true, message: "Daily chat cleanup complete", results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
