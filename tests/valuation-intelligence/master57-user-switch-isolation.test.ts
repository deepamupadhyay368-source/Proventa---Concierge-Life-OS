import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  createSessionLoadGuard,
  type SessionLoadToken,
  type WorkspaceSessionStatus,
} from '@/components/valuation-intelligence/session-load-guard';

interface WorkspaceState {
  authRequired: boolean;
  cases: string[];
  selectedCase: string | null;
  evalResult: string | null;
  sources: string[];
  persistedReports: string[];
  reportInfo: string | null;
  showReportPreview: boolean;
  statusMsg: string | null;
  errorMsg: string | null;
  amendReason: string;
  busy: boolean;
  activeTab: string;
}

function makeEmptyState(): WorkspaceState {
  return {
    authRequired: false,
    cases: [],
    selectedCase: null,
    evalResult: null,
    sources: [],
    persistedReports: [],
    reportInfo: null,
    showReportPreview: false,
    statusMsg: null,
    errorMsg: null,
    amendReason: '',
    busy: false,
    activeTab: 'new',
  };
}

function createHarness() {
  const guard = createSessionLoadGuard();
  const state = makeEmptyState();
  let fetchCalls = 0;

  function resetUserScopedState() {
    state.cases = [];
    state.selectedCase = null;
    state.evalResult = null;
    state.sources = [];
    state.persistedReports = [];
    state.reportInfo = null;
    state.showReportPreview = false;
    state.statusMsg = null;
    state.errorMsg = null;
    state.amendReason = '';
    state.busy = false;
    state.activeTab = 'new';
  }

  function applySession(status: WorkspaceSessionStatus, userId: string | null) {
    const t = guard.transition(status, userId);
    if (t.action === 'wait' || t.action === 'noop') return t;
    if (t.action === 'clear') {
      resetUserScopedState();
      state.authRequired = true;
      return t;
    }
    if (t.resetPrevious) {
      resetUserScopedState();
    }
    state.authRequired = false;
    const loadToken = guard.beginLoad(t.token);
    if (loadToken) {
      fetchCalls += 1;
    }
    return { ...t, loadToken };
  }

  function commitLoadResponse(
    loadToken: SessionLoadToken | null,
    payload: { cases: string[]; sources: string[]; reports: string[]; status?: number }
  ): boolean {
    if (!guard.isLoadCurrent(loadToken)) return false;
    if (payload.status === 401) {
      state.authRequired = true;
      state.cases = [];
      state.selectedCase = null;
      state.evalResult = null;
      state.sources = [];
      state.persistedReports = [];
      state.reportInfo = null;
      state.showReportPreview = false;
      return true;
    }
    state.authRequired = false;
    state.cases = payload.cases;
    state.sources = payload.sources;
    state.persistedReports = payload.reports;
    return true;
  }

  return {
    guard,
    state,
    applySession,
    commitLoadResponse,
    getFetchCalls: () => fetchCalls,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('Master 5.7 — Authenticated User-Switch Isolation', () => {
  it('makes zero authenticated-only fetches while session is loading or unauthenticated', () => {
    const h = createHarness();

    const loading = h.applySession('loading', null);
    expect(loading.action).toBe('wait');
    expect(h.getFetchCalls()).toBe(0);

    const unauth = h.applySession('unauthenticated', null);
    expect(unauth.action).toBe('clear');
    expect(h.state.authRequired).toBe(true);
    expect(h.getFetchCalls()).toBe(0);
    expect(h.guard.getActiveUserId()).toBeNull();
  });

  it('immediately aborts User A requests and clears User A state on direct A -> B switch', () => {
    const h = createHarness();

    const tA = h.applySession('authenticated', 'user-a');
    expect(tA.action).toBe('load');
    if (tA.action !== 'load' || !tA.loadToken) throw new Error('Expected load token for A');
    const tokenA = tA.loadToken;
    const actionA = h.guard.captureRequest();

    // Populate User A workspace data
    expect(
      h.commitLoadResponse(tokenA, {
        cases: ['CASE-A-1'],
        sources: ['SRC-A'],
        reports: ['REP-A-1'],
      })
    ).toBe(true);
    h.state.selectedCase = 'CASE-A-1';
    h.state.evalResult = 'EVAL-A-1';
    h.state.reportInfo = 'PDF-A-1';
    h.state.showReportPreview = true;
    h.state.statusMsg = 'Loaded CASE-A-1';
    h.state.errorMsg = 'User A warning';
    h.state.amendReason = 'User A reviewer draft';
    h.state.busy = true;
    h.state.activeTab = 'reports';

    // Direct transition from User A to User B without intermediate logout
    const tB = h.applySession('authenticated', 'user-b');
    expect(tB.action).toBe('load');
    if (tB.action !== 'load' || !tB.loadToken) throw new Error('Expected load token for B');
    const tokenB = tB.loadToken;

    // User A requests must be aborted immediately
    expect(tokenA.signal.aborted).toBe(true);
    expect(actionA.signal?.aborted).toBe(true);
    expect(h.guard.isLoadCurrent(tokenA)).toBe(false);
    expect(h.guard.isCurrent(actionA)).toBe(false);

    // Every user-scoped field must be cleared before User B resolves
    expect(tB.resetPrevious).toBe(true);
    expect(h.state).toEqual(makeEmptyState());
    expect(h.guard.getActiveUserId()).toBe('user-b');
    expect(h.getFetchCalls()).toBe(2);

    // User B response commits cleanly
    expect(
      h.commitLoadResponse(tokenB, {
        cases: ['CASE-B-1'],
        sources: ['SRC-B'],
        reports: ['REP-B-1'],
      })
    ).toBe(true);
    expect(h.state.cases).toEqual(['CASE-B-1']);
    expect(h.state.sources).toEqual(['SRC-B']);
    expect(h.state.persistedReports).toEqual(['REP-B-1']);
  });

  it('rejects delayed stale User A responses (including 401 and mutations) after User B activates', async () => {
    const h = createHarness();

    const tA = h.applySession('authenticated', 'user-a');
    if (tA.action !== 'load' || !tA.loadToken) throw new Error('Expected load token for A');
    const tokenA = tA.loadToken;
    const mutationA = h.guard.captureRequest();

    const delayedA = deferred<{ cases: string[]; sources: string[]; reports: string[] }>();
    const delayedA401 = deferred<{ cases: string[]; sources: string[]; reports: string[]; status: number }>();

    // Switch directly to User B before User A promises settle
    const tB = h.applySession('authenticated', 'user-b');
    if (tB.action !== 'load' || !tB.loadToken) throw new Error('Expected load token for B');
    const tokenB = tB.loadToken;

    h.commitLoadResponse(tokenB, {
      cases: ['CASE-B-OWNED'],
      sources: ['SRC-B'],
      reports: ['REP-B-OWNED'],
    });
    h.state.selectedCase = 'CASE-B-OWNED';
    h.state.busy = true;

    // Resolve stale User A success and 401 responses after User B already rendered
    delayedA.resolve({ cases: ['CASE-A-LEAK'], sources: ['SRC-A'], reports: ['REP-A-LEAK'] });
    delayedA401.resolve({ cases: [], sources: [], reports: [], status: 401 });

    const appliedSuccess = h.commitLoadResponse(tokenA, await delayedA.promise);
    const applied401 = h.commitLoadResponse(tokenA, await delayedA401.promise);
    const mutationStillCurrent = h.guard.isCurrent(mutationA);

    expect(appliedSuccess).toBe(false);
    expect(applied401).toBe(false);
    expect(mutationStillCurrent).toBe(false);

    // User B state and busy flag remain completely untouched
    expect(h.state.authRequired).toBe(false);
    expect(h.state.cases).toEqual(['CASE-B-OWNED']);
    expect(h.state.selectedCase).toBe('CASE-B-OWNED');
    expect(h.state.persistedReports).toEqual(['REP-B-OWNED']);
    expect(h.state.busy).toBe(true);
  });

  it('preserves valid state and avoids duplicate fetches on same-user session refresh', () => {
    const h = createHarness();

    const first = h.applySession('authenticated', 'user-a');
    if (first.action !== 'load' || !first.loadToken) throw new Error('Expected initial load');
    const initialToken = first.loadToken;

    h.commitLoadResponse(initialToken, {
      cases: ['CASE-A-1'],
      sources: ['SRC-A'],
      reports: ['REP-A-1'],
    });
    h.state.selectedCase = 'CASE-A-1';

    // Transient loading flicker followed by same-user authenticated refresh
    const flicker = h.applySession('loading', null);
    expect(flicker.action).toBe('wait');
    expect(initialToken.signal.aborted).toBe(false);

    const refresh = h.applySession('authenticated', 'user-a');
    expect(refresh.action).toBe('noop');
    expect(initialToken.signal.aborted).toBe(false);
    expect(h.getFetchCalls()).toBe(1);
    expect(h.state.cases).toEqual(['CASE-A-1']);
    expect(h.state.selectedCase).toBe('CASE-A-1');
    expect(h.state.persistedReports).toEqual(['REP-A-1']);
  });

  it('clears user-scoped state and aborts outstanding requests on logout', () => {
    const h = createHarness();

    const tA = h.applySession('authenticated', 'user-a');
    if (tA.action !== 'load' || !tA.loadToken) throw new Error('Expected load token for A');
    const tokenA = tA.loadToken;

    h.commitLoadResponse(tokenA, {
      cases: ['CASE-A-1'],
      sources: ['SRC-A'],
      reports: ['REP-A-1'],
    });
    h.state.selectedCase = 'CASE-A-1';
    h.state.evalResult = 'EVAL-A-1';
    h.state.reportInfo = 'PDF-A-1';
    h.state.showReportPreview = true;

    const logout = h.applySession('unauthenticated', null);
    expect(logout.action).toBe('clear');
    expect(tokenA.signal.aborted).toBe(true);
    expect(h.guard.isLoadCurrent(tokenA)).toBe(false);
    expect(h.state.authRequired).toBe(true);
    expect(h.state.cases).toEqual([]);
    expect(h.state.selectedCase).toBeNull();
    expect(h.state.evalResult).toBeNull();
    expect(h.state.sources).toEqual([]);
    expect(h.state.persistedReports).toEqual([]);
    expect(h.state.reportInfo).toBeNull();
    expect(h.state.showReportPreview).toBe(false);

    // Late response after logout cannot repopulate state
    expect(
      h.commitLoadResponse(tokenA, {
        cases: ['CASE-A-GHOST'],
        sources: ['SRC-A'],
        reports: ['REP-A-GHOST'],
      })
    ).toBe(false);
    expect(h.state.cases).toEqual([]);
  });

  it('aborts on dispose/unmount and allows clean reload on StrictMode remount', () => {
    const h = createHarness();

    const mount1 = h.applySession('authenticated', 'user-a');
    if (mount1.action !== 'load' || !mount1.loadToken) throw new Error('Expected mount 1 load');

    h.guard.dispose();
    expect(mount1.loadToken.signal.aborted).toBe(true);
    expect(h.guard.isLoadCurrent(mount1.loadToken)).toBe(false);

    const mount2 = h.applySession('authenticated', 'user-a');
    expect(mount2.action).toBe('load');
    if (mount2.action !== 'load' || !mount2.loadToken) throw new Error('Expected mount 2 load');
    expect(mount2.loadToken.signal.aborted).toBe(false);
    expect(h.getFetchCalls()).toBe(2);
  });

  it('wires ValuationIntelligenceWorkspace to the guard and preserves Master 5.3-5.5 invariants', () => {
    const workspacePath = path.join(
      process.cwd(),
      'src/components/valuation-intelligence/ValuationIntelligenceWorkspace.tsx'
    );
    const source = fs.readFileSync(workspacePath, 'utf8');

    expect(source).toContain("from './session-load-guard'");
    expect(source).toContain('createSessionLoadGuard()');
    expect(source).toContain('resetUserScopedState');
    expect(source).toContain('guard.isLoadCurrent(loadToken)');
    expect(source).toContain('guard.isCurrent(requestToken)');
    expect(source).toContain('guard.dispose()');
    expect(source).toContain('transition.resetPrevious');
    expect(source).toContain('setCases([])');
    expect(source).toContain('setSelectedCase(null)');
    expect(source).toContain('setEvalResult(null)');
    expect(source).toContain('setSources([])');
    expect(source).toContain('setPersistedReports([])');
    expect(source).toContain('setReportInfo(null)');
    expect(source).toContain('setShowReportPreview(false)');
    expect(source).toContain("setAmendReason('')");

    // Preserve Master 5.3–5.5 controls
    expect(source).toContain('useSession()');
    expect(source).toContain('comparables: []');
    expect(source).toContain('parseOptionalPositive(');
    expect(source).toContain('parseOptionalNonNegative(');
    expect(source).toContain('Optional User-Supplied Assumptions (Unverified)');
  });
});
