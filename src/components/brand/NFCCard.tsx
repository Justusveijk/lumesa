'use client';

import { motion } from 'framer-motion';
import { Wordmark } from './Wordmark';

interface NFCCardProps {
  className?: string;
}

export function NFCCard({ className = '' }: NFCCardProps) {
  return (
    <div className={`relative max-w-[460px] aspect-square ${className}`}>
      <motion.div
        initial={{ opacity: 0, y: 28 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1] }}
        className="relative w-full h-full rounded-2xl bg-bone p-8 flex flex-col justify-between -rotate-2 overflow-hidden"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0.12 0 0 0 0 0.09 0 0 0 0 0.06 0 0 0 0 0.12 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
          backgroundBlendMode: 'overlay',
        }}
      >
        <div className="text-cream">
          <Wordmark size="lg" className="text-cream" />
        </div>

        <div className="flex items-end justify-between">
          <p className="text-cream/60 font-body text-sm tracking-eyebrow uppercase">
            Tap to begin
          </p>

          {/* NFC pulse rings */}
          <div className="relative w-16 h-16 flex items-center justify-center">
            <div className="w-3 h-3 rounded-full bg-terracotta relative z-10" />
            {[0, 1, 2].map((i) => (
              <motion.div
                key={i}
                className="absolute inset-0 rounded-full border border-terracotta/40"
                initial={{ scale: 0.2, opacity: 0.8 }}
                animate={{ scale: 1.8, opacity: 0 }}
                transition={{
                  duration: 2.6,
                  delay: i * 0.65,
                  repeat: Infinity,
                  ease: 'easeOut',
                }}
              />
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
