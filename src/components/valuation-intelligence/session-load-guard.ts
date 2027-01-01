export type WorkspaceSessionStatus = 'loading' | 'authenticated' | 'unauthenticated';

export interface SessionRequestToken {
  readonly epoch: number;
  readonly userId: string | null;
  readonly signal: AbortSignal | null;
}

export interface SessionLoadToken extends SessionRequestToken {
  readonly loadSeq: number;
  readonly signal: AbortSignal;
}

export type SessionTransitionResult =
  | { readonly action: 'wait' }
  | { readonly action: 'clear' }
  | { readonly action: 'noop' }
  | {
      readonly action: 'load';
      readonly resetPrevious: boolean;
      readonly token: SessionRequestToken & { readonly signal: AbortSignal };
    };

export interface SessionLoadGuard {
  transition(status: WorkspaceSessionStatus, userId: string | null): SessionTransitionResult;
  beginLoad(expectedToken?: SessionRequestToken | null): SessionLoadToken | null;
  captureRequest(): SessionRequestToken;
  isCurrent(token: SessionRequestToken | null | undefined): boolean;
  isLoadCurrent(token: SessionLoadToken | null | undefined): boolean;
  getActiveUserId(): string | null;
  dispose(): void;
}

/**
 * Coordinates session transitions, request cancellation, and stale-response
 * rejection for ValuationIntelligenceWorkspace so data belonging to one
 * authenticated account can never persist or overwrite state after switching
 * directly to another account or signing out.
 */
export function createSessionLoadGuard(): SessionLoadGuard {
  let activeUserId: string | null = null;
  let epoch = 0;
  let loadSeq = 0;
  let activeController: AbortController | null = null;

  function abortAndBumpEpoch(nextUserId: string | null): void {
    if (activeController) {
      activeController.abort();
      activeController = null;
    }
    epoch += 1;
    loadSeq += 1;
    activeUserId = nextUserId;
  }

  function isCurrent(token: SessionRequestToken | null | undefined): boolean {
    if (!token) return false;
    if (token.signal?.aborted) return false;
    return token.epoch === epoch && token.userId === activeUserId;
  }

  return {
    transition(status: WorkspaceSessionStatus, userId: string | null): SessionTransitionResult {
      if (status === 'loading') {
        return { action: 'wait' };
      }

      if (status !== 'authenticated' || !userId) {
        abortAndBumpEpoch(null);
        return { action: 'clear' };
      }

      if (activeUserId === userId) {
        return { action: 'noop' };
      }

      const resetPrevious = activeUserId !== null && activeUserId !== userId;
      abortAndBumpEpoch(userId);
      const controller = new AbortController();
      activeController = controller;

      return {
        action: 'load',
        resetPrevious,
        token: {
          epoch,
          userId,
          signal: controller.signal,
        },
      };
    },

    beginLoad(expectedToken?: SessionRequestToken | null): SessionLoadToken | null {
      if (expectedToken && !isCurrent(expectedToken)) {
        return null;
      }
      if (!activeUserId || !activeController) {
        return null;
      }
      loadSeq += 1;
      return {
        epoch,
        userId: activeUserId,
        signal: activeController.signal,
        loadSeq,
      };
    },

    captureRequest(): SessionRequestToken {
      return {
        epoch,
        userId: activeUserId,
        signal: activeController?.signal ?? null,
      };
    },

    isCurrent,

    isLoadCurrent(token: SessionLoadToken | null | undefined): boolean {
      if (!token) return false;
      return isCurrent(token) && token.loadSeq === loadSeq;
    },

    getActiveUserId(): string | null {
      return activeUserId;
    },

    dispose(): void {
      abortAndBumpEpoch(null);
    },
  };
}
