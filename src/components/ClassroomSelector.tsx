import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Classroom {
  id: string;
  name: string;
}

interface ClassroomSelectorProps {
  value: string | null;
  onChange: (id: string) => void;
  className?: string;
}

export function ClassroomSelector({ value, onChange, className }: ClassroomSelectorProps) {
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);

  useEffect(() => {
    supabase.from("classrooms").select("*").order("name").then(({ data }) => {
      if (data) {
        setClassrooms(data);
        if (!value && data.length > 0) {
          onChange(data[0].id);
        }
      }
    });
  }, []);

  return (
    <Select value={value ?? undefined} onValueChange={onChange}>
      <SelectTrigger className={className}>
        <SelectValue placeholder="Select classroom" />
      </SelectTrigger>
      <SelectContent>
        {classrooms.map((c) => (
          <SelectItem key={c.id} value={c.id}>
            {c.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
