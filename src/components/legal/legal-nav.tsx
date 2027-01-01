'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { LEGAL_DOCUMENTS } from '@/lib/legal/versions';

export function LegalNav() {
  const pathname = usePathname();

  return (
    <nav className="space-y-1">
      {LEGAL_DOCUMENTS.map((doc) => {
        const isActive = pathname === doc.href;
        return (
          <Link
            key={doc.href}
            href={doc.href}
            className={`flex items-center justify-between px-3.5 py-2.5 rounded-[3px] text-xs font-medium transition-colors ${
              isActive
                ? 'bg-[#C8A96E] text-[#0A0E14]'
                : 'text-[#C4BCB0] hover:text-[#F4EFE6] hover:bg-[#111722]'
            }`}
          >
            <span>{doc.shortTitle}</span>
            <span className={`text-[10px] font-mono tabular-nums ${isActive ? 'text-[#DDE2DB]' : 'text-[#C4BCB0]'}`}>
              v{doc.version}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

export function LegalHeader({
  title,
  subtitle,
  version,
  effectiveDate,
}: {
  title: string;
  subtitle: string;
  version: string;
  effectiveDate: string;
}) {
  return (
    <div className="border-b border-[#1E2736] pb-8 mb-10">
      <Link
        href="/legal"
        className="inline-flex items-center gap-2 text-xs font-semibold text-[#C8A96E] hover:text-[#C8A96E] mb-6 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5 text-[#C8A96E]" /> Back to Legal &amp; Trust Hub
      </Link>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <span className="px-2.5 py-0.5 rounded-[3px] text-[10px] font-semibold tracking-wider uppercase bg-[#111722] text-[#C8A96E] border border-[#1E2736]">
          Version {version}
        </span>
        <span className="text-xs text-[#C4BCB0]">Effective: {effectiveDate}</span>
      </div>
      <h1 className="text-3xl sm:text-4xl font-semibold text-[#F4EFE6] tracking-tight">
        {title}
      </h1>
      <p className="mt-3 text-sm text-[#C4BCB0] leading-relaxed max-w-2xl">
        {subtitle}
      </p>
    </div>
  );
}
