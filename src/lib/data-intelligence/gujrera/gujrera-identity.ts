/**
 * PROVENTA — Stage E.1: GujRERA Project & Promoter Identity Resolution
 *
 * Provides deterministic normalization and duplicate detection keys for:
 *  - GujRERA Registration Numbers (PR/GJ/...)
 *  - Promoter / Developer legal entity names (preserving raw legalEntityName!)
 *  - Project slug generation
 */

import crypto from 'node:crypto';

const LEGAL_SUFFIX_PATTERN =
  /\b(private limited|pvt\.?\s*ltd\.?|limited|ltd\.?|llp|l\.l\.p\.?|opc|developers?|buildcon|infratech|infra|projects?|realty|realtors?|enterprises?|constructions?|group|associates?|homes?|housing)\b/gi;

export function normalizeReraRegistrationNo(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[\\]+/g, '/');
  if (cleaned.length < 6) return null;
  // Accept standard GujRERA PR/GJ/... or legacy RAA/MAA/CAA formats
  if (!/^[A-Z0-9][A-Z0-9\/_-]{5,80}$/.test(cleaned)) return null;
  return cleaned;
}

export function normalizePromoterName(raw?: string | null): string | null {
  if (!raw) return null;
  const base = raw
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(LEGAL_SUFFIX_PATTERN, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return base.length >= 2 ? base : raw.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() || null;
}

export function normalizeProjectNameKey(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length >= 2 ? cleaned : null;
}

export function buildProjectSlug(name: string, normalizedRera?: string | null): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'gujrera-project';
  const suffixSeed = normalizedRera || name;
  const hash = crypto.createHash('sha256').update(suffixSeed).digest('hex').slice(0, 8);
  return `${base}-${hash}`;
}

export function buildDeveloperSlug(name: string): string {
  const norm = normalizePromoterName(name) || name.toLowerCase();
  const base = norm.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'promoter';
  const hash = crypto.createHash('sha256').update(norm).digest('hex').slice(0, 8);
  return `${base}-${hash}`;
}

export function computeImportItemDedupeKey(input: {
  sourceCode: string;
  normalizedRera?: string | null;
  projectName?: string | null;
  district?: string | null;
  rowIndex: number;
}): string {
  const basis = input.normalizedRera
    ? `${input.sourceCode}|RERA|${input.normalizedRera}`
    : `${input.sourceCode}|NAME|${normalizeProjectNameKey(input.projectName) ?? 'unknown'}|${(input.district ?? '').trim().toLowerCase()}|${input.rowIndex}`;
  return crypto.createHash('sha256').update(basis).digest('hex').slice(0, 32);
}

export function computePayloadSha256(content: string | Buffer): string {
  return crypto.createHash('sha256').update(content).digest('hex');
}
