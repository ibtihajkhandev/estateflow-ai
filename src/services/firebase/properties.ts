import {
  collection,
  deleteDoc,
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
import type { Property, PropertyStatus } from '../../types';
import { INITIAL_PROPERTIES } from '../../data/mockData';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './errors';
import { deletePropertyImage } from './storage';

const COLLECTION_NAME = 'properties';

function toMillis(value: unknown): number | undefined {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  if (typeof value === 'number') return value;
  return undefined;
}

function formatAddedAt(ms?: number): string {
  if (!ms) return 'Saved';
  return new Date(ms).toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function mapDocToProperty(id: string, data: Record<string, unknown>): Property {
  const createdAtMs = toMillis(data.createdAt);
  const updatedAtMs = toMillis(data.updatedAt);

  return {
    id,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : undefined,
    isDemo: Boolean(data.isDemo),
    mlsId: typeof data.mlsId === 'string' ? data.mlsId : id,
    title: typeof data.title === 'string' ? data.title : 'Untitled Property',
    zone: typeof data.zone === 'string' ? data.zone : 'Karachi',
    type:
      data.type === 'Villa' ||
      data.type === 'Penthouse' ||
      data.type === 'Residence' ||
      data.type === 'Commercial'
        ? data.type
        : 'Villa',
    beds: typeof data.beds === 'number' ? data.beds : 0,
    baths: typeof data.baths === 'number' ? data.baths : 0,
    areaLabel: typeof data.areaLabel === 'string' ? data.areaLabel : '500 Sq Yards',
    specsSummary: typeof data.specsSummary === 'string' ? data.specsSummary : '',
    pricePkrCr: typeof data.pricePkrCr === 'number' ? data.pricePkrCr : 0,
    priceLabel:
      typeof data.priceLabel === 'string'
        ? data.priceLabel
        : `PKR ${Number(data.pricePkrCr ?? 0).toFixed(2)} Cr`,
    status:
      data.status === 'Active' ||
      data.status === 'Pending Offer' ||
      data.status === 'Under Offer' ||
      data.status === 'Sold'
        ? data.status
        : 'Active',
    views: typeof data.views === 'number' ? data.views : 0,
    qualifiedOffers:
      typeof data.qualifiedOffers === 'number' ? data.qualifiedOffers : 0,
    escrowNote: typeof data.escrowNote === 'string' ? data.escrowNote : '',
    imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : undefined,
    imageStoragePath:
      typeof data.imageStoragePath === 'string'
        ? data.imageStoragePath
        : undefined,
    featured: Boolean(data.featured),
    addedAt: formatAddedAt(createdAtMs),
    description: typeof data.description === 'string' ? data.description : '',
    createdAtMs,
    updatedAtMs,
  };
}

function sanitizeImageUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return undefined;
    }
  } catch {
    return undefined;
  }
  return trimmed.slice(0, 1000);
}

export function subscribeProperties(
  userId: string,
  onData: (properties: Property[]) => void,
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
        .map((snap) => mapDocToProperty(snap.id, snap.data()))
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
            : 'Unable to load properties from Firestore.'
        );
        console.error(wrapped);
      }
    }
  );
}

export async function createPropertyRecord(
  userId: string,
  propertyId: string,
  draft: Omit<Property, 'id' | 'views' | 'addedAt'>
): Promise<void> {
  const path = `${COLLECTION_NAME}/${propertyId}`;
  const cleanImageUrl = sanitizeImageUrl(draft.imageUrl);

  const payload: Record<string, unknown> = {
    ownerId: userId,
    mlsId: draft.mlsId.trim().slice(0, 64),
    title: draft.title.trim().slice(0, 160),
    zone: draft.zone.trim().slice(0, 80),
    type: draft.type,
    beds: Math.max(0, Math.min(50, Number(draft.beds) || 0)),
    baths: Math.max(0, Math.min(50, Number(draft.baths) || 0)),
    areaLabel: draft.areaLabel.trim().slice(0, 60),
    specsSummary: draft.specsSummary.trim().slice(0, 240),
    pricePkrCr: Math.max(0.01, Math.min(10000, Number(draft.pricePkrCr) || 1)),
    priceLabel: draft.priceLabel.trim().slice(0, 60),
    status: draft.status,
    views: 1,
    qualifiedOffers: Math.max(0, Number(draft.qualifiedOffers) || 0),
    escrowNote: draft.escrowNote.trim().slice(0, 120),
    featured: Boolean(draft.featured),
    isDemo: Boolean(draft.isDemo),
    description: draft.description.trim().slice(0, 2000),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (cleanImageUrl) payload.imageUrl = cleanImageUrl;
  if (draft.imageStoragePath) {
    payload.imageStoragePath = draft.imageStoragePath.slice(0, 300);
  }

  try {
    await setDoc(doc(db, COLLECTION_NAME, propertyId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePropertyRecord(
  propertyId: string,
  draft: Omit<Property, 'id' | 'views' | 'addedAt'>
): Promise<void> {
  const path = `${COLLECTION_NAME}/${propertyId}`;
  const cleanImageUrl = sanitizeImageUrl(draft.imageUrl);

  const payload: Record<string, unknown> = {
    mlsId: draft.mlsId.trim().slice(0, 64),
    title: draft.title.trim().slice(0, 160),
    zone: draft.zone.trim().slice(0, 80),
    type: draft.type,
    beds: Math.max(0, Math.min(50, Number(draft.beds) || 0)),
    baths: Math.max(0, Math.min(50, Number(draft.baths) || 0)),
    areaLabel: draft.areaLabel.trim().slice(0, 60),
    specsSummary: draft.specsSummary.trim().slice(0, 240),
    pricePkrCr: Math.max(0.01, Math.min(10000, Number(draft.pricePkrCr) || 1)),
    priceLabel: draft.priceLabel.trim().slice(0, 60),
    status: draft.status,
    qualifiedOffers: Math.max(0, Number(draft.qualifiedOffers) || 0),
    escrowNote: draft.escrowNote.trim().slice(0, 120),
    featured: Boolean(draft.featured),
    description: draft.description.trim().slice(0, 2000),
    updatedAt: serverTimestamp(),
  };

  if (cleanImageUrl) payload.imageUrl = cleanImageUrl;
  if (draft.imageStoragePath) {
    payload.imageStoragePath = draft.imageStoragePath.slice(0, 300);
  }

  try {
    await updateDoc(doc(db, COLLECTION_NAME, propertyId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePropertyStatusRecord(
  propertyId: string,
  status: PropertyStatus
): Promise<void> {
  const path = `${COLLECTION_NAME}/${propertyId}`;
  const escrowNote =
    status === 'Active'
      ? 'Active Listing'
      : status === 'Sold'
      ? 'Marked Sold'
      : status;

  try {
    await updateDoc(doc(db, COLLECTION_NAME, propertyId), {
      status,
      escrowNote,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePropertyDescriptionRecord(
  propertyId: string,
  description: string
): Promise<void> {
  const path = `${COLLECTION_NAME}/${propertyId}`;
  try {
    await updateDoc(doc(db, COLLECTION_NAME, propertyId), {
      description: description.trim().slice(0, 2000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePropertyRecord(
  propertyId: string,
  imageStoragePath?: string
): Promise<void> {
  const path = `${COLLECTION_NAME}/${propertyId}`;
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, propertyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
  if (imageStoragePath) {
    await deletePropertyImage(imageStoragePath);
  }
}

export async function seedDemoPropertiesForUser(userId: string): Promise<number> {
  const batch = writeBatch(db);
  const sampleItems = INITIAL_PROPERTIES.slice(0, 6);

  for (const item of sampleItems) {
    const newId = `demo_${Date.now()}_${item.id}`;
    const ref = doc(db, COLLECTION_NAME, newId);
    const payload: Record<string, unknown> = {
      ownerId: userId,
      mlsId: item.mlsId,
      title: item.title,
      zone: item.zone,
      type: item.type,
      beds: item.beds,
      baths: item.baths,
      areaLabel: item.areaLabel,
      specsSummary: item.specsSummary,
      pricePkrCr: item.pricePkrCr,
      priceLabel: item.priceLabel,
      status: item.status,
      views: item.views,
      qualifiedOffers: item.qualifiedOffers,
      escrowNote: item.escrowNote,
      featured: item.featured,
      isDemo: true,
      description: item.description,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const cleanImg = sanitizeImageUrl(item.imageUrl);
    if (cleanImg) payload.imageUrl = cleanImg;
    batch.set(ref, payload);
  }

  try {
    await batch.commit();
    return sampleItems.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, COLLECTION_NAME);
  }
}
