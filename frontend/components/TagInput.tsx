"use client";

import { Plus, X } from "lucide-react";
import { KeyboardEvent, useState } from "react";
import { Input } from "./Form";

type Props = {
  value: string[];
  onChange: (value: string[]) => void;
  suggestions: string[];
  placeholder?: string;
};

export default function TagInput({ value, onChange, suggestions, placeholder }: Props) {
  const [text, setText] = useState("");
  const remaining = suggestions.filter((tag) => !value.includes(tag) && tag.includes(text.trim()));

  function add(tag: string) {
    const clean = tag.trim();
    if (clean && !value.includes(clean)) onChange([...value, clean]);
    setText("");
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      add(text);
    }
  }

  return (
    <div>
      <Input
        value={text}
        placeholder={placeholder}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => add(text)}
      />
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {value.map((tag) => (
            <span
              key={tag}
              className="flex items-center gap-1 text-xs px-2.5 py-1 bg-secondary/10 rounded-full text-secondary"
            >
              {tag}
              <button type="button" aria-label={`حذف ${tag}`} onClick={() => onChange(value.filter((item) => item !== tag))}>
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
      {remaining.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {remaining.map((tag) => (
            <button
              type="button"
              key={tag}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => add(tag)}
              className="flex items-center gap-1 text-xs px-2.5 py-1 border border-dashed border-slate-300 rounded-full"
            >
              <Plus size={12} />
              {tag}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
