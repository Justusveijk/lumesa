'use client';

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Wordmark } from '@/components/brand/Wordmark';
import { Button } from '@/components/ui/Button';
import { Upload, FileText } from 'lucide-react';
import { toast } from 'sonner';

export default function OnboardingPage() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [menuText, setMenuText] = useState('');

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);

    const form = e.currentTarget;
    const formData = new FormData();

    const name = (form.elements.namedItem('name') as HTMLInputElement).value;
    const email = (form.elements.namedItem('email') as HTMLInputElement).value;
    const address = (form.elements.namedItem('address') as HTMLInputElement).value;

    // First create the restaurant
    try {
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

      // For now, we create via a simple POST. In production this would go through proper auth.
      const res = await fetch('/api/onboarding/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, address, slug }),
      });

      if (!res.ok) throw new Error('Failed to create restaurant');
      const { restaurantId } = await res.json();

      // Then parse the menu
      formData.append('restaurantId', restaurantId);
      if (file) {
        formData.append('file', file);
      } else if (menuText) {
        formData.append('text', menuText);
      } else {
        toast.error('Please upload a menu or paste the text.');
        setLoading(false);
        return;
      }

      const parseRes = await fetch('/api/menu/parse', {
        method: 'POST',
        body: formData,
      });

      if (!parseRes.ok) throw new Error('Failed to parse menu');
      const { dishes } = await parseRes.json();

      sessionStorage.setItem('mesa_onboarding', JSON.stringify({
        restaurantId,
        slug,
        dishes,
      }));

      router.push('/onboarding/review');
    } catch (err) {
      toast.error('Something went wrong. Please try again.');
      setLoading(false);
    }
  }

  function handleFileDrop(e: React.DragEvent) {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) setFile(droppedFile);
  }

  return (
    <div className="min-h-dvh px-6 py-12">
      <div className="max-w-lg mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
          className="text-center mb-10"
        >
          <Wordmark size="sm" className="mb-6" />
          <h1 className="font-display font-normal text-3xl tracking-display text-bone mb-2">
            Get your restaurant on MESA.
          </h1>
          <p className="font-body text-bone-soft">
            Upload your menu. We will do the rest.
          </p>
        </motion.div>

        <motion.form
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.15, ease: [0.2, 0.8, 0.2, 1] }}
          onSubmit={handleSubmit}
          className="space-y-4"
        >
          <input
            name="name"
            type="text"
            required
            placeholder="Restaurant name"
            className="w-full px-4 py-3 rounded-xl bg-cream-light border border-line font-body text-bone placeholder:text-bone-mid/50 focus:outline-none focus:border-terracotta transition-colors"
          />
          <input
            name="address"
            type="text"
            placeholder="Address"
            className="w-full px-4 py-3 rounded-xl bg-cream-light border border-line font-body text-bone placeholder:text-bone-mid/50 focus:outline-none focus:border-terracotta transition-colors"
          />
          <input
            name="email"
            type="email"
            required
            placeholder="Owner email"
            className="w-full px-4 py-3 rounded-xl bg-cream-light border border-line font-body text-bone placeholder:text-bone-mid/50 focus:outline-none focus:border-terracotta transition-colors"
          />

          <div className="pt-4">
            <p className="font-body text-sm font-medium text-bone mb-3">
              Upload your menu
            </p>

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleFileDrop}
              onClick={() => fileRef.current?.click()}
              className="border-2 border-dashed border-line-strong rounded-xl p-8 text-center cursor-pointer hover:border-terracotta transition-colors"
            >
              {file ? (
                <div className="flex items-center justify-center gap-2">
                  <FileText className="w-5 h-5 text-terracotta" />
                  <span className="font-body text-bone">{file.name}</span>
                </div>
              ) : (
                <>
                  <Upload className="w-8 h-8 text-bone-mid mx-auto mb-2" strokeWidth={1.5} />
                  <p className="font-body text-bone-soft text-sm">
                    Drop a PDF, JPG, or PNG. Or click to browse.
                  </p>
                </>
              )}
            </div>

            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </div>

          <div className="text-center py-2">
            <span className="font-body text-sm text-bone-mid">or paste your menu text</span>
          </div>

          <textarea
            value={menuText}
            onChange={(e) => setMenuText(e.target.value)}
            placeholder="Paste your menu here..."
            rows={6}
            className="w-full px-4 py-3 rounded-xl bg-cream-light border border-line font-body text-bone placeholder:text-bone-mid/50 focus:outline-none focus:border-terracotta transition-colors resize-none"
          />

          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading ? 'Parsing your menu...' : 'Upload and continue'}
          </Button>
        </motion.form>
      </div>
    </div>
  );
}
