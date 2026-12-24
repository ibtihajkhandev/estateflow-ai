import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { Lead, LeadNote, LeadStatus } from '../../types';
import { INITIAL_LEADS } from '../../data/mockData';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './errors';

const COLLECTION_NAME = 'leads';
const MAX_NOTES = 50;

function toMillis(value: unknown): number | undefined {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number') return value;
  return undefined;
}

function formatRelativeTime(ms?: number): string {
  if (!ms) return 'Saved';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(ms).toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'short',
  });
}

function mapDocToLead(id: string, data: Record<string, unknown>): Lead {
  const createdAtMs = toMillis(data.createdAt);
  const updatedAtMs = toMillis(data.updatedAt);
  const rawNotes = Array.isArray(data.notes) ? data.notes : [];

  const notes: LeadNote[] = rawNotes
    .filter((n): n is Record<string, unknown> => typeof n === 'object' && n !== null)
    .slice(0, MAX_NOTES)
    .map((n, idx) => ({
      id: typeof n.id === 'string' ? n.id : `note-${idx}`,
      timestamp: typeof n.timestamp === 'string' ? n.timestamp : 'Saved',
      author: typeof n.author === 'string' ? n.author : 'Agency Admin',
      channel:
        n.channel === 'WhatsApp' ||
        n.channel === 'Phone' ||
        n.channel === 'AI' ||
        n.channel === 'AI Demo' ||
        n.channel === 'Viewing'
          ? n.channel
          : 'Phone',
      message: typeof n.message === 'string' ? n.message : '',
    }));

  const status: LeadStatus =
    data.status === 'New' ||
    data.status === 'Contacted' ||
    data.status === 'Qualified' ||
    data.status === 'Closed'
      ? data.status
      : 'New';

  return {
    id,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : undefined,
    isDemo: Boolean(data.isDemo),
    initials: typeof data.initials === 'string' ? data.initials : 'LD',
    name: typeof data.name === 'string' ? data.name : 'Unnamed Lead',
    segment: typeof data.segment === 'string' ? data.segment : 'Private Buyer',
    email: typeof data.email === 'string' ? data.email : '',
    phone: typeof data.phone === 'string' ? data.phone : '',
    targetAsset: typeof data.targetAsset === 'string' ? data.targetAsset : '',
    targetSpecs: typeof data.targetSpecs === 'string' ? data.targetSpecs : '',
    zone: typeof data.zone === 'string' ? data.zone : 'Karachi',
    budgetPkrCr: typeof data.budgetPkrCr === 'number' ? data.budgetPkrCr : 0,
    budgetLabel:
      typeof data.budgetLabel === 'string'
        ? data.budgetLabel
        : `PKR ${Number(data.budgetPkrCr ?? 0).toFixed(1)} Cr`,
    financingNote: typeof data.financingNote === 'string' ? data.financingNote : '',
    aiMatch: typeof data.aiMatch === 'number' ? data.aiMatch : 0,
    status,
    source: typeof data.source === 'string' ? data.source : 'Web Form',
    followUpDate:
      typeof data.followUpDate === 'string' && data.followUpDate.trim()
        ? data.followUpDate.trim()
        : undefined,
    lastActivity: formatRelativeTime(updatedAtMs ?? createdAtMs),
    notes,
    createdAtMs,
    updatedAtMs,
  };
}

function buildInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase().slice(0, 4);
  }
  return (name.trim().slice(0, 2) || 'LD').toUpperCase();
}

export function subscribeLeads(
  userId: string,
  onData: (leads: Lead[]) => void,
  onError: (message: string) => void
): () => void {
  const q = query(
    collection(db, COLLECTION_NAME),
    where('ownerId', '==', userId),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((snap) => mapDocToLead(snap.id, snap.data()))
        .sort(
          (a, b) =>
            (b.updatedAtMs ?? b.createdAtMs ?? 0) -
            (a.updatedAtMs ?? a.createdAtMs ?? 0)
        );
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
      } catch (wrapped) {
        onError(
          error instanceof Error
            ? error.message
            : 'Unable to load leads from Firestore.'
        );
        console.error(wrapped);
      }
    }
  );
}

export async function createLeadRecord(
  userId: string,
  leadId: string,
  authorName: string,
  draft: Omit<Lead, 'id' | 'initials' | 'lastActivity' | 'notes'>
): Promise<LeadNote[]> {
  const path = `${COLLECTION_NAME}/${leadId}`;
  const initialNotes: LeadNote[] = [
    {
      id: `note_${Date.now()}`,
      timestamp: new Date().toLocaleDateString('en-PK', {
        day: 'numeric',
        month: 'short',
      }),
      author: authorName.slice(0, 80),
      channel: 'AI Demo',
      message: `Created buyer lead for ${draft.targetAsset} (${draft.budgetLabel}).`.slice(0, 400),
    },
  ];

  const cleanFollowUp = draft.followUpDate?.trim().slice(0, 20);
  const payload: Record<string, unknown> = {
    ownerId: userId,
    initials: buildInitials(draft.name),
    name: draft.name.trim().slice(0, 120),
    segment: draft.segment.trim().slice(0, 80),
    email: draft.email.trim().slice(0, 160),
    phone: draft.phone.trim().slice(0, 40),
    targetAsset: draft.targetAsset.trim().slice(0, 160),
    targetSpecs: draft.targetSpecs.trim().slice(0, 160),
    zone: draft.zone.trim().slice(0, 80),
    budgetPkrCr: Math.max(0, Math.min(10000, Number(draft.budgetPkrCr) || 0)),
    budgetLabel: draft.budgetLabel.trim().slice(0, 60),
    financingNote: draft.financingNote.trim().slice(0, 120),
    aiMatch: Math.max(0, Math.min(100, Math.round(Number(draft.aiMatch) || 0))),
    status: draft.status,
    source: draft.source.trim().slice(0, 60) || 'Web Form',
    isDemo: Boolean(draft.isDemo),
    notes: initialNotes,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (cleanFollowUp) {
    payload.followUpDate = cleanFollowUp;
  }

  try {
    await setDoc(doc(db, COLLECTION_NAME, leadId), payload);
    return initialNotes;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateLeadRecord(
  leadId: string,
  draft: Omit<Lead, 'id' | 'initials' | 'lastActivity' | 'notes'>
): Promise<void> {
  const path = `${COLLECTION_NAME}/${leadId}`;
  const cleanFollowUp = draft.followUpDate?.trim().slice(0, 20);
  try {
    await updateDoc(doc(db, COLLECTION_NAME, leadId), {
      initials: buildInitials(draft.name),
      name: draft.name.trim().slice(0, 120),
      segment: draft.segment.trim().slice(0, 80),
      email: draft.email.trim().slice(0, 160),
      phone: draft.phone.trim().slice(0, 40),
      targetAsset: draft.targetAsset.trim().slice(0, 160),
      targetSpecs: draft.targetSpecs.trim().slice(0, 160),
      zone: draft.zone.trim().slice(0, 80),
      budgetPkrCr: Math.max(0, Math.min(10000, Number(draft.budgetPkrCr) || 0)),
      budgetLabel: draft.budgetLabel.trim().slice(0, 60),
      financingNote: draft.financingNote.trim().slice(0, 120),
      aiMatch: Math.max(0, Math.min(100, Math.round(Number(draft.aiMatch) || 0))),
      status: draft.status,
      source: draft.source.trim().slice(0, 60) || 'Web Form',
      followUpDate: cleanFollowUp ? cleanFollowUp : deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateLeadStatusRecord(
  leadId: string,
  status: LeadStatus
): Promise<void> {
  const path = `${COLLECTION_NAME}/${leadId}`;
  try {
    await updateDoc(doc(db, COLLECTION_NAME, leadId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateLeadFollowUpRecord(
  leadId: string,
  followUpDate: string | null
): Promise<void> {
  const path = `${COLLECTION_NAME}/${leadId}`;
  const cleanFollowUp = followUpDate?.trim().slice(0, 20);
  try {
    await updateDoc(doc(db, COLLECTION_NAME, leadId), {
      followUpDate: cleanFollowUp ? cleanFollowUp : deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function applyAiQualificationRecord(
  leadId: string,
  existingNotes: LeadNote[],
  params: {
    aiMatch: number;
    status?: LeadStatus;
    note: LeadNote;
  }
): Promise<LeadNote[]> {
  const path = `${COLLECTION_NAME}/${leadId}`;
  const updatedNotes = [params.note, ...existingNotes].slice(0, MAX_NOTES);
  const payload: Record<string, unknown> = {
    aiMatch: Math.max(0, Math.min(100, Math.round(Number(params.aiMatch) || 0))),
    notes: updatedNotes,
    updatedAt: serverTimestamp(),
  };
  if (params.status) {
    payload.status = params.status;
  }
  try {
    await updateDoc(doc(db, COLLECTION_NAME, leadId), payload);
    return updatedNotes;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addLeadNoteRecord(
  leadId: string,
  existingNotes: LeadNote[],
  note: LeadNote
): Promise<LeadNote[]> {
  const path = `${COLLECTION_NAME}/${leadId}`;
  const updatedNotes = [note, ...existingNotes].slice(0, MAX_NOTES);
  try {
    await updateDoc(doc(db, COLLECTION_NAME, leadId), {
      notes: updatedNotes,
      updatedAt: serverTimestamp(),
    });
    return updatedNotes;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLeadRecord(leadId: string): Promise<void> {
  const path = `${COLLECTION_NAME}/${leadId}`;
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, leadId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedDemoLeadsForUser(userId: string): Promise<number> {
  const batch = writeBatch(db);
  const sampleLeads = INITIAL_LEADS.slice(0, 5);

  for (const item of sampleLeads) {
    const newId = `demo_${Date.now()}_${item.id}`;
    batch.set(doc(db, COLLECTION_NAME, newId), {
      ownerId: userId,
      initials: item.initials,
      name: item.name,
      segment: item.segment,
      email: item.email,
      phone: item.phone,
      targetAsset: item.targetAsset,
      targetSpecs: item.targetSpecs,
      zone: item.zone,
      budgetPkrCr: item.budgetPkrCr,
      budgetLabel: item.budgetLabel,
      financingNote: item.financingNote,
      aiMatch: item.aiMatch,
      status: item.status,
      source: item.source,
      isDemo: true,
      notes: item.notes.slice(0, MAX_NOTES),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return sampleLeads.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, COLLECTION_NAME);
  }
}
