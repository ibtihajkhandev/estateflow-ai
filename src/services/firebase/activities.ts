import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import type { ActivityEvent } from '../../types';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './errors';

const COLLECTION_NAME = 'activities';

function toMillis(value: unknown): number | undefined {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number') return value;
  return undefined;
}

function formatTimeAgo(ms?: number): string {
  if (!ms) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(ms).toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'short',
  });
}

function mapDocToActivity(
  id: string,
  data: Record<string, unknown>
): ActivityEvent {
  const createdAtMs = toMillis(data.createdAt);
  return {
    id,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : undefined,
    isDemo: Boolean(data.isDemo),
    title: typeof data.title === 'string' ? data.title : 'Activity',
    summary: typeof data.summary === 'string' ? data.summary : '',
    category:
      data.category === 'qualification' ||
      data.category === 'viewing' ||
      data.category === 'valuation'
        ? data.category
        : 'viewing',
    relatedLeadId:
      typeof data.relatedLeadId === 'string' ? data.relatedLeadId : undefined,
    relatedPropertyId:
      typeof data.relatedPropertyId === 'string'
        ? data.relatedPropertyId
        : undefined,
    timeAgo: formatTimeAgo(createdAtMs),
    createdAtMs,
  };
}

export function subscribeActivities(
  userId: string,
  onData: (activities: ActivityEvent[]) => void,
  onError: (message: string) => void
): () => void {
  const q = query(
    collection(db, COLLECTION_NAME),
    where('ownerId', '==', userId),
    limit(50)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((snap) => mapDocToActivity(snap.id, snap.data()))
        .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
      } catch (wrapped) {
        onError(
          error instanceof Error
            ? error.message
            : 'Unable to load activities from Firestore.'
        );
        console.error(wrapped);
      }
    }
  );
}

export async function createActivityRecord(
  userId: string,
  evt: Omit<ActivityEvent, 'id' | 'timeAgo'>
): Promise<void> {
  const id = `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `${COLLECTION_NAME}/${id}`;
  const payload: Record<string, unknown> = {
    ownerId: userId,
    title: evt.title.trim().slice(0, 160),
    summary: evt.summary.trim().slice(0, 600),
    category: evt.category,
    isDemo: Boolean(evt.isDemo),
    createdAt: serverTimestamp(),
  };

  if (evt.relatedLeadId) {
    payload.relatedLeadId = evt.relatedLeadId.slice(0, 128);
  }
  if (evt.relatedPropertyId) {
    payload.relatedPropertyId = evt.relatedPropertyId.slice(0, 128);
  }

  try {
    await setDoc(doc(db, COLLECTION_NAME, id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
