import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth/session';
import { computeOwnerPortfolioSummary } from '@/lib/real-estate-intelligence/property-os-service';
import { checkPassportCreationEntitlement } from '@/lib/real-estate-intelligence/entitlements';

const createPassportSchema = z.object({
  action: z.literal('CREATE_PASSPORT'),
  nickname: z.string().trim().min(2).max(120),
  propertyCategory: z.enum(['RESIDENTIAL', 'COMMERCIAL', 'LAND', 'INDUSTRIAL']),
  propertyType: z.enum(['APARTMENT', 'VILLA', 'OFFICE', 'PLOT', 'RETAIL', 'WAREHOUSE', 'BUNGALOW']),
  address: z.string().trim().min(5).max(300),
  locality: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(80).default('Ahmedabad'),
  linkedRegistryPropertyId: z.string().trim().optional().nullable(),
  carpetAreaSqFt: z.number().positive().optional().nullable(),
  acquisitionDate: z.string().optional().nullable(),
  purchasePriceRupees: z.number().min(0).default(0),
  currentEstimatedRupees: z.number().min(0).default(0),
  occupancyStatus: z.enum(['OWNER_OCCUPIED', 'RENTED', 'VACANT']).default('OWNER_OCCUPIED'),
  ownershipNotes: z.string().trim().max(1000).optional().nullable(),
  documentKeys: z.array(z.string().trim().min(1)).max(30).default([]),
});

const addExpenseSchema = z.object({
  action: z.literal('ADD_EXPENSE'),
  passportId: z.string().trim().min(1),
  category: z.enum([
    'ACQUISITION',
    'STAMP_DUTY_REGISTRATION',
    'PROPERTY_TAX',
    'MAINTENANCE',
    'RENOVATION',
    'UTILITIES',
    'INSURANCE',
    'BROKERAGE',
    'OTHER',
  ]),
  amountRupees: z.number().positive(),
  expenseDate: z.string().min(4),
  description: z.string().trim().min(2).max(300),
  receiptDocKey: z.string().trim().optional().nullable(),
});

const addLeaseSchema = z.object({
  action: z.literal('ADD_LEASE'),
  passportId: z.string().trim().min(1),
  tenantName: z.string().trim().min(2).max(120),
  tenantContact: z.string().trim().max(120).optional().nullable(),
  monthlyRentRupees: z.number().positive(),
  securityDepositRupees: z.number().min(0).default(0),
  leaseStartDate: z.string().min(4),
  leaseEndDate: z.string().min(4),
  status: z.enum(['ACTIVE', 'EXPIRING_SOON', 'ENDED']).default('ACTIVE'),
  agreementDocKey: z.string().trim().optional().nullable(),
});

const addMaintenanceSchema = z.object({
  action: z.literal('ADD_MAINTENANCE'),
  passportId: z.string().trim().min(1),
  title: z.string().trim().min(2).max(160),
  contractorName: z.string().trim().max(120).optional().nullable(),
  costRupees: z.number().min(0).default(0),
  scheduledDate: z.string().optional().nullable(),
  status: z.enum(['OPEN', 'SCHEDULED', 'COMPLETED']).default('OPEN'),
  notes: z.string().trim().max(600).optional().nullable(),
});

const addTimelineSchema = z.object({
  action: z.literal('ADD_TIMELINE'),
  passportId: z.string().trim().min(1),
  eventType: z.enum([
    'ACQUISITION',
    'REGISTRATION',
    'RENOVATION',
    'REPAIR',
    'LEASE_SIGNED',
    'VALUATION_UPDATE',
    'EXPENSE',
  ]),
  eventDate: z.string().min(4),
  title: z.string().trim().min(2).max(160),
  details: z.string().trim().max(600).optional().nullable(),
});

function generatePassportCode(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `PV-OS-${year}-${suffix}`;
}

function serializePassport(p: {
  id: string;
  ownerUserId: string;
  passportCode: string;
  linkedRegistryPropertyId: string | null;
  nickname: string;
  propertyCategory: string;
  propertyType: string;
  address: string;
  locality: string;
  city: string;
  carpetAreaSqFt: number | null;
  acquisitionDate: Date | null;
  purchasePricePaise: bigint;
  currentEstimatedPaise: bigint;
  ownershipNotes: string | null;
  occupancyStatus: string;
  isPrivate: boolean;
  documentKeys: string[];
  createdAt: Date;
  updatedAt: Date;
  expenses: Array<{
    id: string;
    category: string;
    amountPaise: bigint;
    expenseDate: Date;
    description: string;
    receiptDocKey: string | null;
  }>;
  leases: Array<{
    id: string;
    tenantName: string;
    tenantContact: string | null;
    monthlyRentPaise: bigint;
    securityDepositPaise: bigint;
    leaseStartDate: Date;
    leaseEndDate: Date;
    status: string;
    agreementDocKey: string | null;
  }>;
  maintenanceRecords: Array<{
    id: string;
    title: string;
    contractorName: string | null;
    costPaise: bigint;
    scheduledDate: Date | null;
    completedDate: Date | null;
    status: string;
    notes: string | null;
  }>;
  timelineEvents: Array<{
    id: string;
    eventType: string;
    eventDate: Date;
    title: string;
    details: string | null;
  }>;
  documents?: Array<{
    id: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    sha256Checksum: string;
    createdAt: Date;
  }>;
}) {
  return {
    ...p,
    purchasePricePaise: p.purchasePricePaise.toString(),
    currentEstimatedPaise: p.currentEstimatedPaise.toString(),
    expenses: p.expenses.map((e) => ({ ...e, amountPaise: e.amountPaise.toString() })),
    leases: p.leases.map((l) => ({
      ...l,
      monthlyRentPaise: l.monthlyRentPaise.toString(),
      securityDepositPaise: l.securityDepositPaise.toString(),
    })),
    maintenanceRecords: p.maintenanceRecords.map((m) => ({
      ...m,
      costPaise: m.costPaise.toString(),
    })),
    documents: (p.documents ?? []).map((doc) => ({
      ...doc,
      downloadUrl: `/api/real-estate/property-os/documents/${doc.id}`,
    })),
  };
}

/**
 * GET /api/real-estate/property-os
 * Strictly private owner portfolio endpoint.
 * Scoped EXCLUSIVELY to ownerUserId === session.user.id.
 */
export async function GET() {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Authentication required to access Property OS.' }, { status: 401 });
    }

    const [passports, valuationCases] = await Promise.all([
      db.propertyPassport.findMany({
        where: {
          ownerUserId: session.user.id,
          deletedAt: null,
        },
        include: {
          expenses: { orderBy: { expenseDate: 'desc' } },
          leases: { orderBy: { leaseEndDate: 'asc' } },
          maintenanceRecords: { orderBy: { createdAt: 'desc' } },
          timelineEvents: { orderBy: { eventDate: 'desc' } },
          documents: {
            select: {
              id: true,
              fileName: true,
              mimeType: true,
              sizeBytes: true,
              sha256Checksum: true,
              createdAt: true,
            },
            orderBy: { createdAt: 'desc' },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      db.valuationCase.findMany({
        where: { ownerUserId: session.user.id },
        select: {
          id: true,
          referenceCode: true,
          propertyTitle: true,
          locality: true,
          city: true,
          assetCategory: true,
          status: true,
          confidenceLabel: true,
          marketValueMidPaise: true,
          lastEvaluatedAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
    ]);

    const summary = computeOwnerPortfolioSummary(passports);

    return NextResponse.json({
      summary,
      passports: passports.map(serializePassport),
      valuationHistory: valuationCases.map((vc) => ({
        ...vc,
        marketValueMidPaise:
          vc.marketValueMidPaise !== null ? vc.marketValueMidPaise.toString() : null,
      })),
    });
  } catch (err) {
    console.error('[GET /api/real-estate/property-os]', err);
    return NextResponse.json({ error: 'Failed to load Property OS portfolio.' }, { status: 500 });
  }
}

/**
 * POST /api/real-estate/property-os
 * Supports CREATE_PASSPORT, ADD_EXPENSE, ADD_LEASE, ADD_MAINTENANCE, ADD_TIMELINE.
 * Enforces strict ownerUserId === session.user.id ownership check (403 on cross-user IDOR).
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const userId = session.user.id;
    const body = await req.json();
    const action = body?.action;

    if (action === 'CREATE_PASSPORT') {
      const userRoles = (session.user as { roles?: string[] }).roles ?? [];
      const entitlement = await checkPassportCreationEntitlement(userId, userRoles);
      if (!entitlement.allowed) {
        return NextResponse.json(
          {
            error: `Property Passport limit reached (${entitlement.used}/${entitlement.limit} on ${entitlement.tier} plan).`,
            entitlement,
          },
          { status: 403 }
        );
      }
      const parsed = createPassportSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: 'Invalid passport payload.', details: parsed.error.flatten().fieldErrors },
          { status: 400 }
        );
      }
      const d = parsed.data;
      const passport = await db.propertyPassport.create({
        data: {
          ownerUserId: userId,
          passportCode: generatePassportCode(),
          linkedRegistryPropertyId: d.linkedRegistryPropertyId ?? null,
          nickname: d.nickname,
          propertyCategory: d.propertyCategory,
          propertyType: d.propertyType,
          address: d.address,
          locality: d.locality,
          city: d.city,
          carpetAreaSqFt: d.carpetAreaSqFt ?? null,
          acquisitionDate: d.acquisitionDate ? new Date(d.acquisitionDate) : null,
          purchasePricePaise: BigInt(Math.round(d.purchasePriceRupees * 100)),
          currentEstimatedPaise: BigInt(Math.round((d.currentEstimatedRupees || d.purchasePriceRupees) * 100)),
          occupancyStatus: d.occupancyStatus,
          ownershipNotes: d.ownershipNotes ?? null,
          isPrivate: true,
          documentKeys: d.documentKeys,
          timelineEvents: {
            create: {
              ownerUserId: userId,
              eventType: 'ACQUISITION',
              eventDate: d.acquisitionDate ? new Date(d.acquisitionDate) : new Date(),
              title: `Digital Property Passport created for ${d.nickname}`,
              details: `Private Property OS record initialized in ${d.locality}, ${d.city}.`,
            },
          },
        },
        include: {
          expenses: true,
          leases: true,
          maintenanceRecords: true,
          timelineEvents: true,
        },
      });
      return NextResponse.json({ passport: serializePassport(passport) }, { status: 201 });
    }

    // All child-record actions require strict ownership verification of the target passport
    const targetPassportId = typeof body?.passportId === 'string' ? body.passportId : '';
    if (!targetPassportId) {
      return NextResponse.json({ error: 'passportId is required.' }, { status: 400 });
    }

    const existingPassport = await db.propertyPassport.findUnique({
      where: { id: targetPassportId },
      select: { id: true, ownerUserId: true, deletedAt: true },
    });

    if (!existingPassport || existingPassport.deletedAt) {
      return NextResponse.json({ error: 'Property Passport not found.' }, { status: 404 });
    }
    if (existingPassport.ownerUserId !== userId) {
      return NextResponse.json(
        { error: 'Forbidden: You do not have access to this private Property Passport.' },
        { status: 403 }
      );
    }

    if (action === 'ADD_EXPENSE') {
      const parsed = addExpenseSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: 'Invalid expense payload.', details: parsed.error.flatten().fieldErrors },
          { status: 400 }
        );
      }
      const d = parsed.data;
      const expense = await db.propertyExpense.create({
        data: {
          passportId: d.passportId,
          ownerUserId: userId,
          category: d.category,
          amountPaise: BigInt(Math.round(d.amountRupees * 100)),
          expenseDate: new Date(d.expenseDate),
          description: d.description,
          receiptDocKey: d.receiptDocKey ?? null,
        },
      });
      return NextResponse.json(
        { expense: { ...expense, amountPaise: expense.amountPaise.toString() } },
        { status: 201 }
      );
    }

    if (action === 'ADD_LEASE') {
      const parsed = addLeaseSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: 'Invalid lease payload.', details: parsed.error.flatten().fieldErrors },
          { status: 400 }
        );
      }
      const d = parsed.data;
      const lease = await db.propertyLease.create({
        data: {
          passportId: d.passportId,
          ownerUserId: userId,
          tenantName: d.tenantName,
          tenantContact: d.tenantContact ?? null,
          monthlyRentPaise: BigInt(Math.round(d.monthlyRentRupees * 100)),
          securityDepositPaise: BigInt(Math.round(d.securityDepositRupees * 100)),
          leaseStartDate: new Date(d.leaseStartDate),
          leaseEndDate: new Date(d.leaseEndDate),
          status: d.status,
          agreementDocKey: d.agreementDocKey ?? null,
        },
      });
      return NextResponse.json(
        {
          lease: {
            ...lease,
            monthlyRentPaise: lease.monthlyRentPaise.toString(),
            securityDepositPaise: lease.securityDepositPaise.toString(),
          },
        },
        { status: 201 }
      );
    }

    if (action === 'ADD_MAINTENANCE') {
      const parsed = addMaintenanceSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: 'Invalid maintenance payload.', details: parsed.error.flatten().fieldErrors },
          { status: 400 }
        );
      }
      const d = parsed.data;
      const record = await db.propertyMaintenance.create({
        data: {
          passportId: d.passportId,
          ownerUserId: userId,
          title: d.title,
          contractorName: d.contractorName ?? null,
          costPaise: BigInt(Math.round(d.costRupees * 100)),
          scheduledDate: d.scheduledDate ? new Date(d.scheduledDate) : null,
          status: d.status,
          notes: d.notes ?? null,
        },
      });
      return NextResponse.json(
        { maintenance: { ...record, costPaise: record.costPaise.toString() } },
        { status: 201 }
      );
    }

    if (action === 'ADD_TIMELINE') {
      const parsed = addTimelineSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: 'Invalid timeline event payload.', details: parsed.error.flatten().fieldErrors },
          { status: 400 }
        );
      }
      const d = parsed.data;
      const evt = await db.propertyTimelineEvent.create({
        data: {
          passportId: d.passportId,
          ownerUserId: userId,
          eventType: d.eventType,
          eventDate: new Date(d.eventDate),
          title: d.title,
          details: d.details ?? null,
        },
      });
      return NextResponse.json({ timelineEvent: evt }, { status: 201 });
    }

    if (action === 'ADD_DOCUMENT') {
      const docKey = typeof body?.documentKey === 'string' ? body.documentKey.trim() : '';
      if (
        !docKey ||
        docKey.length > 240 ||
        docKey.includes('..') ||
        docKey.includes('\\') ||
        docKey.startsWith('/') ||
        /[\x00-\x1f]/.test(docKey)
      ) {
        return NextResponse.json(
          { error: 'Valid safe documentKey reference (1-240 chars, no path traversal) is required.' },
          { status: 400 }
        );
      }
      const current = await db.propertyPassport.findUnique({
        where: { id: targetPassportId },
        select: { documentKeys: true },
      });
      const updated = await db.propertyPassport.update({
        where: { id: targetPassportId },
        data: {
          documentKeys: Array.from(new Set([...(current?.documentKeys ?? []), docKey])),
        },
        select: { id: true, documentKeys: true },
      });
      return NextResponse.json(
        {
          passport: updated,
          notice:
            'Metadata reference recorded only. Binary file uploads remain fail-closed (HTTP 503) pending external malware-scanner provisioning.',
        },
        { status: 201 }
      );
    }

    return NextResponse.json({ error: 'Unsupported Property OS action.' }, { status: 400 });
  } catch (err) {
    console.error('[POST /api/real-estate/property-os]', err);
    return NextResponse.json({ error: 'Failed to update Property OS record.' }, { status: 500 });
  }
}

const updateExpenseSchema = z.object({
  action: z.literal('UPDATE_EXPENSE'),
  id: z.string().trim().min(1),
  category: z
    .enum([
      'ACQUISITION',
      'STAMP_DUTY_REGISTRATION',
      'PROPERTY_TAX',
      'MAINTENANCE',
      'RENOVATION',
      'UTILITIES',
      'INSURANCE',
      'BROKERAGE',
      'OTHER',
    ])
    .optional(),
  amountRupees: z.number().finite().positive().max(1_000_000_000).optional(),
  expenseDate: z
    .string()
    .refine((v) => !Number.isNaN(new Date(v).getTime()), 'Invalid expenseDate')
    .optional(),
  description: z.string().trim().min(2).max(300).optional(),
});

const updateLeaseSchema = z.object({
  action: z.literal('UPDATE_LEASE'),
  id: z.string().trim().min(1),
  tenantName: z.string().trim().min(2).max(120).optional(),
  monthlyRentRupees: z.number().finite().positive().max(100_000_000).optional(),
  leaseEndDate: z
    .string()
    .refine((v) => !Number.isNaN(new Date(v).getTime()), 'Invalid leaseEndDate')
    .optional(),
  status: z.enum(['ACTIVE', 'EXPIRING_SOON', 'ENDED']).optional(),
});

const updatePassportSchema = z.object({
  action: z.literal('UPDATE_PASSPORT'),
  id: z.string().trim().min(1),
  nickname: z.string().trim().min(2).max(120).optional(),
  occupancyStatus: z.enum(['OWNER_OCCUPIED', 'RENTED', 'VACANT']).optional(),
  currentEstimatedRupees: z.number().finite().min(0).max(100_000_000_000).optional(),
  carpetAreaSqFt: z.number().finite().positive().max(1_000_000).nullable().optional(),
  ownershipNotes: z.string().trim().max(1000).nullable().optional(),
});

const updateMaintenanceSchema = z.object({
  action: z.literal('UPDATE_MAINTENANCE'),
  id: z.string().trim().min(1),
  title: z.string().trim().min(2).max(160).optional(),
  contractorName: z.string().trim().max(120).nullable().optional(),
  costRupees: z.number().finite().min(0).max(1_000_000_000).optional(),
  scheduledDate: z
    .string()
    .refine((v) => !Number.isNaN(new Date(v).getTime()), 'Invalid scheduledDate')
    .nullable()
    .optional(),
  completedDate: z
    .string()
    .refine((v) => !Number.isNaN(new Date(v).getTime()), 'Invalid completedDate')
    .nullable()
    .optional(),
  status: z.enum(['OPEN', 'SCHEDULED', 'COMPLETED']).optional(),
  notes: z.string().trim().max(600).nullable().optional(),
});

/**
 * PATCH /api/real-estate/property-os
 * Strictly Zod-validated, owner-isolated edit for PropertyPassport, PropertyExpense,
 * PropertyLease, and PropertyMaintenance records (403 on IDOR).
 */
export async function PATCH(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const userId = session.user.id;
    const body = await req.json();
    const action = body?.action;

    if (action === 'UPDATE_PASSPORT') {
      const parsed = updatePassportSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: 'Invalid passport update payload.', details: parsed.error.flatten().fieldErrors },
          { status: 400 }
        );
      }
      const d = parsed.data;
      const existing = await db.propertyPassport.findUnique({
        where: { id: d.id },
        select: { id: true, ownerUserId: true, deletedAt: true },
      });
      if (!existing || existing.deletedAt) {
        return NextResponse.json({ error: 'Property Passport not found.' }, { status: 404 });
      }
      if (existing.ownerUserId !== userId) {
        return NextResponse.json({ error: 'Forbidden: You do not own this Property Passport.' }, { status: 403 });
      }
      const updated = await db.propertyPassport.update({
        where: { id: d.id },
        data: {
          ...(d.nickname !== undefined ? { nickname: d.nickname } : {}),
          ...(d.occupancyStatus !== undefined ? { occupancyStatus: d.occupancyStatus } : {}),
          ...(d.currentEstimatedRupees !== undefined
            ? { currentEstimatedPaise: BigInt(Math.round(d.currentEstimatedRupees * 100)) }
            : {}),
          ...(d.carpetAreaSqFt !== undefined ? { carpetAreaSqFt: d.carpetAreaSqFt } : {}),
          ...(d.ownershipNotes !== undefined ? { ownershipNotes: d.ownershipNotes } : {}),
        },
        include: {
          expenses: { orderBy: { expenseDate: 'desc' } },
          leases: { orderBy: { leaseEndDate: 'asc' } },
          maintenanceRecords: { orderBy: { createdAt: 'desc' } },
          timelineEvents: { orderBy: { eventDate: 'desc' } },
        },
      });
      return NextResponse.json({ passport: serializePassport(updated) });
    }

    if (action === 'UPDATE_MAINTENANCE') {
      const parsed = updateMaintenanceSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: 'Invalid maintenance update payload.', details: parsed.error.flatten().fieldErrors },
          { status: 400 }
        );
      }
      const d = parsed.data;
      const existing = await db.propertyMaintenance.findUnique({
        where: { id: d.id },
        select: { id: true, ownerUserId: true, status: true, completedDate: true },
      });
      if (!existing) {
        return NextResponse.json({ error: 'Maintenance record not found.' }, { status: 404 });
      }
      if (existing.ownerUserId !== userId) {
        return NextResponse.json({ error: 'Forbidden: You do not own this maintenance record.' }, { status: 403 });
      }
      const resolvedCompletedDate =
        d.completedDate !== undefined
          ? d.completedDate
            ? new Date(d.completedDate)
            : null
          : d.status === 'COMPLETED' && !existing.completedDate
            ? new Date()
            : undefined;
      const updated = await db.propertyMaintenance.update({
        where: { id: d.id },
        data: {
          ...(d.title !== undefined ? { title: d.title } : {}),
          ...(d.contractorName !== undefined ? { contractorName: d.contractorName } : {}),
          ...(d.costRupees !== undefined
            ? { costPaise: BigInt(Math.round(d.costRupees * 100)) }
            : {}),
          ...(d.scheduledDate !== undefined
            ? { scheduledDate: d.scheduledDate ? new Date(d.scheduledDate) : null }
            : {}),
          ...(resolvedCompletedDate !== undefined ? { completedDate: resolvedCompletedDate } : {}),
          ...(d.status !== undefined ? { status: d.status } : {}),
          ...(d.notes !== undefined ? { notes: d.notes } : {}),
        },
      });
      return NextResponse.json({
        maintenance: { ...updated, costPaise: updated.costPaise.toString() },
      });
    }

    if (action === 'UPDATE_EXPENSE') {
      const parsed = updateExpenseSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: 'Invalid expense update payload.', details: parsed.error.flatten().fieldErrors },
          { status: 400 }
        );
      }
      const d = parsed.data;
      const existing = await db.propertyExpense.findUnique({
        where: { id: d.id },
        select: { id: true, ownerUserId: true },
      });
      if (!existing) return NextResponse.json({ error: 'Expense not found.' }, { status: 404 });
      if (existing.ownerUserId !== userId) {
        return NextResponse.json({ error: 'Forbidden: You do not own this expense.' }, { status: 403 });
      }
      const updated = await db.propertyExpense.update({
        where: { id: d.id },
        data: {
          ...(d.category ? { category: d.category } : {}),
          ...(d.amountRupees !== undefined
            ? { amountPaise: BigInt(Math.round(d.amountRupees * 100)) }
            : {}),
          ...(d.expenseDate ? { expenseDate: new Date(d.expenseDate) } : {}),
          ...(d.description ? { description: d.description } : {}),
        },
      });
      return NextResponse.json({
        expense: { ...updated, amountPaise: updated.amountPaise.toString() },
      });
    }

    if (action === 'UPDATE_LEASE') {
      const parsed = updateLeaseSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: 'Invalid lease update payload.', details: parsed.error.flatten().fieldErrors },
          { status: 400 }
        );
      }
      const d = parsed.data;
      const existing = await db.propertyLease.findUnique({
        where: { id: d.id },
        select: { id: true, ownerUserId: true },
      });
      if (!existing) return NextResponse.json({ error: 'Lease not found.' }, { status: 404 });
      if (existing.ownerUserId !== userId) {
        return NextResponse.json({ error: 'Forbidden: You do not own this lease.' }, { status: 403 });
      }
      const updated = await db.propertyLease.update({
        where: { id: d.id },
        data: {
          ...(d.tenantName ? { tenantName: d.tenantName } : {}),
          ...(d.monthlyRentRupees !== undefined
            ? { monthlyRentPaise: BigInt(Math.round(d.monthlyRentRupees * 100)) }
            : {}),
          ...(d.leaseEndDate ? { leaseEndDate: new Date(d.leaseEndDate) } : {}),
          ...(d.status ? { status: d.status } : {}),
        },
      });
      return NextResponse.json({
        lease: {
          ...updated,
          monthlyRentPaise: updated.monthlyRentPaise.toString(),
          securityDepositPaise: updated.securityDepositPaise.toString(),
        },
      });
    }

    return NextResponse.json({ error: 'Unsupported PATCH action.' }, { status: 400 });
  } catch (err) {
    console.error('[PATCH /api/real-estate/property-os]', err);
    return NextResponse.json({ error: 'Failed to update record.' }, { status: 500 });
  }
}

/**
 * DELETE /api/real-estate/property-os?type=EXPENSE|LEASE&id=...
 * Owner-isolated deletion for PropertyExpense and PropertyLease records (403 on IDOR).
 */
export async function DELETE(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const userId = session.user.id;
    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type')?.toUpperCase();
    const id = searchParams.get('id')?.trim();

    if (!id || !type) {
      return NextResponse.json({ error: 'type and id query parameters are required.' }, { status: 400 });
    }

    if (type === 'EXPENSE') {
      const existing = await db.propertyExpense.findUnique({
        where: { id },
        select: { id: true, ownerUserId: true },
      });
      if (!existing) return NextResponse.json({ error: 'Expense not found.' }, { status: 404 });
      if (existing.ownerUserId !== userId) {
        return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
      }
      await db.propertyExpense.delete({ where: { id } });
      return NextResponse.json({ deleted: true, type, id });
    }

    if (type === 'LEASE') {
      const existing = await db.propertyLease.findUnique({
        where: { id },
        select: { id: true, ownerUserId: true },
      });
      if (!existing) return NextResponse.json({ error: 'Lease not found.' }, { status: 404 });
      if (existing.ownerUserId !== userId) {
        return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
      }
      await db.propertyLease.delete({ where: { id } });
      return NextResponse.json({ deleted: true, type, id });
    }

    if (type === 'MAINTENANCE') {
      const existing = await db.propertyMaintenance.findUnique({
        where: { id },
        select: { id: true, ownerUserId: true },
      });
      if (!existing) return NextResponse.json({ error: 'Maintenance record not found.' }, { status: 404 });
      if (existing.ownerUserId !== userId) {
        return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
      }
      await db.propertyMaintenance.delete({ where: { id } });
      return NextResponse.json({ deleted: true, type, id });
    }

    if (type === 'TIMELINE') {
      const existing = await db.propertyTimelineEvent.findUnique({
        where: { id },
        select: { id: true, ownerUserId: true },
      });
      if (!existing) return NextResponse.json({ error: 'Timeline event not found.' }, { status: 404 });
      if (existing.ownerUserId !== userId) {
        return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
      }
      await db.propertyTimelineEvent.delete({ where: { id } });
      return NextResponse.json({ deleted: true, type, id });
    }

    if (type === 'PASSPORT') {
      const existing = await db.propertyPassport.findUnique({
        where: { id },
        select: { id: true, ownerUserId: true, deletedAt: true },
      });
      if (!existing || existing.deletedAt) {
        return NextResponse.json({ error: 'Property Passport not found.' }, { status: 404 });
      }
      if (existing.ownerUserId !== userId) {
        return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
      }
      await db.propertyPassport.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
      return NextResponse.json({ deleted: true, softDeleted: true, type, id });
    }

    return NextResponse.json({ error: 'Unsupported delete type.' }, { status: 400 });
  } catch (err) {
    console.error('[DELETE /api/real-estate/property-os]', err);
    return NextResponse.json({ error: 'Failed to delete record.' }, { status: 500 });
  }
}
