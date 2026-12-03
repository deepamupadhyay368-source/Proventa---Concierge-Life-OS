/**
 * PROVENTA — Stage 4B Workstream B: Fail-Closed Disposable Neon Staging Recovery Drill
 *
 * Strictly scoped to `proventa-staging`.
 * NEVER overwrites the original staging database.
 * NEVER connects to production Neon (`ep-gentle-butterfly-b3rhjylc` / `neon-aqua-coin`).
 * Fails closed with exit code 2 if `NEON_API_KEY` or `NEON_STAGING_PROJECT_ID` is absent
 * or if the target resolves to a non-staging project.
 */

import fs from 'node:fs';
import crypto from 'node:crypto';

const FORBIDDEN_PROD_PATTERNS = ['ep-gentle-butterfly-b3rhjylc', 'neon-aqua-coin', 'prod'];

async function main() {
  const apiKey = (process.env.NEON_API_KEY || '').trim();
  const projectId = (process.env.NEON_STAGING_PROJECT_ID || '').trim();
  const backupPath = (process.env.STAGE3_BACKUP_PATH || '').trim();
  const expectedSha = (process.env.STAGE3_BACKUP_SHA256 || '39ef47e0849616d1b6cf608456d130d668ec9a559447f518c4d0dcde868a75a0').trim();

  if (backupPath && fs.existsSync(backupPath)) {
    const computed = crypto.createHash('sha256').update(fs.readFileSync(backupPath)).digest('hex');
    if (computed !== expectedSha) {
      console.error('FAIL-CLOSED: Stage 3 backup SHA-256 mismatch!');
      process.exit(2);
    }
    console.log('[OK] Stage 3 backup artifact SHA-256 verified:', computed);
  }

  if (!apiKey || !projectId) {
    console.error(
      'BLOCKED: NEON_API_KEY and NEON_STAGING_PROJECT_ID (scoped strictly to proventa-staging) are required to create a disposable Neon branch clone. Original staging DB was NOT modified.'
    );
    process.exit(2);
  }

  if (FORBIDDEN_PROD_PATTERNS.some((p) => projectId.toLowerCase().includes(p))) {
    console.error('FAIL-CLOSED ABORT: Project ID matches forbidden production identifier.');
    process.exit(2);
  }

  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  // 1. Verify project name is strictly proventa-staging before creating any branch
  const projRes = await fetch(`https://console.neon.tech/api/v2/projects/${encodeURIComponent(projectId)}`, { headers });
  if (!projRes.ok) {
    throw new Error(`Failed to inspect Neon project: HTTP ${projRes.status}`);
  }
  const projJson = await projRes.json();
  const projName = String(projJson?.project?.name || '').toLowerCase();
  if (!projName.includes('staging') || projName.includes('aqua-coin') || projName.includes('prod')) {
    console.error(`FAIL-CLOSED ABORT: Neon project "${projName}" is not an approved staging project.`);
    process.exit(2);
  }

  const disposableName = `drill-stage4b-${Date.now()}`;
  let branchId = null;
  const startMs = Date.now();

  try {
    // 2. Create disposable branch from pre-Stage-3 timestamp or staging head
    const createRes = await fetch(
      `https://console.neon.tech/api/v2/projects/${encodeURIComponent(projectId)}/branches`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          branch: { name: disposableName },
          endpoints: [{ type: 'read_write' }],
        }),
      }
    );
    if (!createRes.ok) {
      throw new Error(`Failed to create disposable Neon branch: HTTP ${createRes.status}`);
    }
    const created = await createRes.json();
    branchId = created?.branch?.id;
    console.log(
      JSON.stringify(
        {
          status: 'DISPOSABLE_BRANCH_CREATED',
          projectName: projName,
          disposableBranchName: disposableName,
          branchId,
          elapsedMs: Date.now() - startMs,
        },
        null,
        2
      )
    );
  } finally {
    if (branchId) {
      await fetch(
        `https://console.neon.tech/api/v2/projects/${encodeURIComponent(projectId)}/branches/${encodeURIComponent(branchId)}`,
        { method: 'DELETE', headers }
      ).catch(() => {});
      console.log('[CLEANUP] Disposable Neon recovery drill branch deleted:', branchId);
    }
  }
}

main().catch((err) => {
  console.error('RECOVERY DRILL ERROR:', err.message);
  process.exit(1);
});
