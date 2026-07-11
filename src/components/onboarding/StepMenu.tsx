'use client';

import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Surface } from '@/components/brand/Surface';

interface StepMenuProps {
  restaurantId: string;
  onParsed: () => void;
}

const ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,.heic';

export function StepMenu({ restaurantId, onParsed }: StepMenuProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [text, setText] = useState('');
  const [reading, setReading] = useState(false);

  function addFiles(list: FileList | null) {
    if (!list) return;
    setFiles((prev) => [...prev, ...Array.from(list)]);
  }

  async function submit() {
    if (files.length === 0 && !text.trim()) {
      toast.error('Add a photo, a PDF, or paste the menu text.');
      return;
    }
    setReading(true);
    try {
      const form = new FormData();
      form.set('restaurantId', restaurantId);
      files.forEach((f) => form.append('files', f));
      if (text.trim()) form.set('text', text.trim());

      const res = await fetch('/api/menu/parse', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (data.skipped?.length) {
        toast.message(`Skipped ${data.skipped.length} file we could not read.`);
      }
      onParsed();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not read the menu.');
      setReading(false);
    }
  }

  if (reading) {
    return (
      <div className="py-16 text-center">
        <span className="mx-auto mb-6 flex h-3 w-3 items-center justify-center">
          <span className="absolute h-3 w-3 animate-ping rounded-full bg-terracotta/60" />
          <span className="h-3 w-3 rounded-full bg-terracotta" />
        </span>
        <p className="font-display text-2xl tracking-display text-bone">
          Reading your <span className="italic text-terracotta">menu</span>…
        </p>
        <p className="mt-2 font-body text-bone-soft">
          Finding dishes, flavours and allergens. This takes a moment.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <h2 className="mb-2 font-display text-3xl tracking-display text-bone">
        Show us your <span className="italic text-terracotta">menu</span>.
      </h2>
      <Surface className="p-3">
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            addFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
          }}
          className="cursor-pointer rounded-md border border-dashed border-line-strong p-10 text-center transition-colors hover:border-terracotta"
        >
          <p className="font-body text-bone-soft">
            Drop your menu photos or one PDF here. Or click to browse.
          </p>
          <p className="mt-1 font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid">
            JPG · PNG · PDF
          </p>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            multiple
            className="hidden"
            onChange={(e) => addFiles(e.target.files)}
          />
        </div>
      </Surface>

      {files.length > 0 && (
        <ul className="space-y-1">
          {files.map((f, i) => (
            <li
              key={`${f.name}-${i}`}
              className="flex items-center justify-between border-b border-line py-2 font-body text-sm text-bone"
            >
              <span className="truncate">{f.name}</span>
              <button
                type="button"
                onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}
                className="text-bone-mid hover:text-terracotta"
                aria-label={`Remove ${f.name}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <details className="group">
        <summary className="cursor-pointer font-body text-sm text-bone-mid hover:text-bone">
          Or paste the menu text
        </summary>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
          placeholder="Paste your menu here…"
          className="mt-3 w-full resize-none rounded-md border border-line bg-cream-light px-4 py-3 font-body text-bone placeholder:text-bone-mid/60 focus:border-terracotta"
        />
      </details>

      <Button size="lg" className="w-full" onClick={submit}>
        Read my menu
      </Button>
    </div>
  );
}
