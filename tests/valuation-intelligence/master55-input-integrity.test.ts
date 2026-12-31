import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Master 5.5 — Valuation Input Defaults & Provenance Integrity Tests
 *
 * Ensures unsupported numerical assumptions default to blank strings (''),
 * never silently coerce blanks to zero or plausible fallback constants, and
 * visibly distinguish user-supplied (unverified) inputs from official/verified data.
 */
describe('Master 5.5 — Valuation Input Integrity', () => {
  const workspacePath = path.join(
    process.cwd(),
    'src/components/valuation-intelligence/ValuationIntelligenceWorkspace.tsx'
  );
  const source = fs.readFileSync(workspacePath, 'utf8');

  it('defaults monthlyRent, localCapRate, landRateSqFt, buildingAgeYears, and jantriValue to blank strings', () => {
    expect(source).toContain("useState('')");
    expect(source).not.toContain("useState('225000')");
    expect(source).not.toContain("useState('7.5')");
    expect(source).not.toContain("useState('8500')");
    expect(source).not.toContain("useState('4')");
    expect(source).not.toContain("useState('18500000')");
  });

  it('eliminates silent zero or fallback-constant substitutions on optional assumptions', () => {
    expect(source).not.toContain('Number(localCapRate) || 7.5');
    expect(source).not.toContain('Number(buildingAgeYears) || 4');
    expect(source).not.toContain('landVal * 1.45 : 12000');
    expect(source).not.toContain('Number(monthlyRent) || 0');
    expect(source).not.toContain('Number(landRateSqFt) || 0');
    expect(source).toContain('function parseOptionalPositive(');
    expect(source).toContain('function parseOptionalNonNegative(');
  });

  it('labels user-supplied assumptions as unverified and preserves Master 5.3/5.4 controls', () => {
    expect(source).toContain('Optional User-Supplied Assumptions (Unverified)');
    expect(source).toContain('user-supplied cap-rate input (unverified)');
    expect(source).toContain('user-supplied land rate input (unverified)');
    expect(source).toContain('Blank fields remain missing (never 0)');
    expect(source).toContain('comparables: []');
    expect(source).toContain('useSession()');
  });
});
