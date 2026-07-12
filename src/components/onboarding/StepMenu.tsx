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

type Stage = 'reading' | 'found' | 'checking' | 'saving';

export function StepMenu({ restaurantId, onParsed }: StepMenuProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [text, setText] = useState('');
  const [reading, setReading] = useState(false);
  const [stage, setStage] = useState<Stage>('reading');
  const [count, setCount] = useState(0);
  const [total, setTotal] = useState(0);
  const [doneImages, setDoneImages] = useState(0);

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
    setStage('reading');
    setCount(0);
    setTotal(0);
    setDoneImages(0);
    try {
      const form = new FormData();
      form.set('restaurantId', restaurantId);
      files.forEach((f) => form.append('files', f));
      if (text.trim()) form.set('text', text.trim());

      const res = await fetch('/api/menu/parse', { method: 'POST', body: form });
      // Pre-stream errors (rate limit / auth / bad input) come back as JSON.
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Could not read the menu.');
      }

      // Consume the ND-JSON progress stream (Fix Pack 3 §4).
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          let evt: {
            stage?: string;
            count?: number;
            index?: number;
            total?: number;
            found?: number;
            error?: string;
            skipped?: string[];
            unreadable?: string[];
          };
          try {
            evt = JSON.parse(trimmed);
          } catch {
            continue;
          }
          if (evt.stage === 'error') throw new Error(evt.error || 'Could not read the menu.');
          if (evt.stage === 'start') {
            setTotal(evt.total ?? 0);
            setStage('reading');
          }
          if (evt.stage === 'image') {
            // A source finished: bump the running dish count and the progress.
            setCount((c) => c + (evt.found ?? 0));
            setDoneImages((d) => d + 1);
            setStage('found');
          }
          if (evt.stage === 'done') {
            if (evt.unreadable?.length) {
              toast.message(`Couldn't read ${evt.unreadable.join(', ')} — add those by hand.`);
            } else if (evt.skipped?.length) {
              toast.message(`Skipped ${evt.skipped.length} file we could not read.`);
            }
            onParsed();
            return;
          }
          if (evt.stage === 'checking' || evt.stage === 'saving') {
            setStage(evt.stage);
          }
        }
      }
      onParsed(); // stream ended cleanly without an explicit done event
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not read the menu.');
      setReading(false);
      setStage('reading');
    }
  }

  if (reading) {
    const soFar = count > 0 ? ` · ${count} ${count === 1 ? 'dish' : 'dishes'} so far` : '';
    const message =
      stage === 'checking'
        ? 'Checking allergens…'
        : stage === 'saving'
          ? 'Almost there…'
          : total > 1
            ? `Reading image ${Math.min(doneImages + 1, total)} of ${total}${soFar}`
            : `Reading the menu…${soFar}`;
    return (
      <div className="py-16 text-center">
        <span className="relative mx-auto mb-6 flex h-3 w-3 items-center justify-center">
          <span className="absolute h-3 w-3 animate-ping rounded-full bg-terracotta/60" />
          <span className="h-3 w-3 rounded-full bg-terracotta" />
        </span>
        <p className="font-display text-2xl tracking-display text-bone" aria-live="polite">
          {message}
        </p>
        {files.length > 1 && (
          <p className="mx-auto mt-3 max-w-xs font-body text-sm text-bone-soft">
            Larger menus take a little longer. This runs once.
          </p>
        )}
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
