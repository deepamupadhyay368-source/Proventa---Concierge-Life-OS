import { describe, expect, it, vi, beforeEach } from 'vitest';
import { GUJARAT_IGR_APPLICATION_PACKAGE } from '@/lib/data-intelligence/gujarat-igr-application-package';
import { GUJARAT_DATA_ONBOARDING_SPECS } from '@/lib/data-intelligence/gujarat-onboarding-spec';

const mockGetSession = vi.fn();
vi.mock('@/lib/auth/session', () => ({ getSession: () => mockGetSession() }));
vi.mock('@/lib/real-estate-intelligence/rate-limit', () => ({
  checkRateLimitAsync: async () => ({ allowed: true, remaining: 29, resetAt: Date.now() + 60000 }),
}));

describe('Stage 4C — Gujarat IGR Application Package & Operational Activation Status', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.NEON_API_KEY;
    delete process.env.NEON_STAGING_PROJECT_ID;
    delete process.env.PROVENTA_AV_SCANNER_URL;
    delete process.env.VALUATION_AV_WEBHOOK_URL;
    delete process.env.RISK_AV_WEBHOOK_URL;
    delete process.env.VALUATION_UPLOADS_ENABLED;
    delete process.env.RISK_UPLOADS_ENABLED;
  });

  it('enforces DPDP PII exclusion, zero CAPTCHA bypass, and 6-source onboarding completeness', () => {
    expect(GUJARAT_DATA_ONBOARDING_SPECS).toHaveLength(6);
    expect(GUJARAT_IGR_APPLICATION_PACKAGE.explicitlyExcludedPiiFields.length).toBeGreaterThanOrEqual(3);
    expect(GUJARAT_IGR_APPLICATION_PACKAGE.mandatoryIngestionControls.captchaBypassProhibited).toBe(true);
    expect(GUJARAT_IGR_APPLICATION_PACKAGE.mandatoryIngestionControls.syntheticRecordsProhibited).toBe(true);
    expect(GUJARAT_IGR_APPLICATION_PACKAGE.mandatoryIngestionControls.humanReviewerApprovalRequired).toBe(true);
  });

  it('enforces Admin RBAC (401/403/200) and reports honest fail-closed activation status', async () => {
    const route = await import('@/app/api/admin/data-intelligence/activation-status/route');

    mockGetSession.mockResolvedValueOnce(null);
    expect((await route.GET()).status).toBe(401);

    mockGetSession.mockResolvedValueOnce({ user: { id: 'c1', role: 'CUSTOMER', roles: ['CUSTOMER'] } });
    expect((await route.GET()).status).toBe(403);

    mockGetSession.mockResolvedValueOnce({ user: { id: 'a1', role: 'ADMIN', roles: ['ADMIN'] } });
    const res = await route.GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.neonDisposableRecoveryDrill.status).toBe('BLOCKED_MISSING_SCOPED_NEON_CREDENTIALS');
    expect(body.malwareScanner.scannerOperational).toBe(false);
    expect(body.malwareScanner.valuationUploadsEnabled).toBe(false);
    expect(body.malwareScanner.riskUploadsEnabled).toBe(false);
    expect(body.avmEmpiricalGate.mode).toBe('SHADOW_OR_ABSTAIN_ONLY');
    expect(body.avmEmpiricalGate.autonomousPromotionBlocked).toBe(true);
  });
});
