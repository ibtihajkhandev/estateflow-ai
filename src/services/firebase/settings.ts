import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import type { AgencySettings } from '../../types';
import { DEFAULT_SETTINGS } from '../../data/mockData';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './errors';

const COLLECTION_NAME = 'settings';

export async function loadUserSettings(userId: string): Promise<AgencySettings> {
  const path = `${COLLECTION_NAME}/${userId}`;
  try {
    const snap = await getDoc(doc(db, COLLECTION_NAME, userId));
    if (!snap.exists()) {
      return DEFAULT_SETTINGS;
    }
    const data = snap.data();
    return {
      ...DEFAULT_SETTINGS,
      agencyName:
        typeof data.agencyName === 'string'
          ? data.agencyName
          : DEFAULT_SETTINGS.agencyName,
      adminName:
        typeof data.adminName === 'string'
          ? data.adminName
          : DEFAULT_SETTINGS.adminName,
      adminRole:
        typeof data.adminRole === 'string'
          ? data.adminRole
          : DEFAULT_SETTINGS.adminRole,
      officeLocation:
        typeof data.officeLocation === 'string'
          ? data.officeLocation
          : DEFAULT_SETTINGS.officeLocation,
      currencyDisplay: 'PKR Cr',
      aiIntentThreshold:
        typeof data.aiIntentThreshold === 'number'
          ? Math.max(50, Math.min(100, data.aiIntentThreshold))
          : DEFAULT_SETTINGS.aiIntentThreshold,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserSettings(
  userId: string,
  settings: AgencySettings
): Promise<void> {
  const path = `${COLLECTION_NAME}/${userId}`;
  try {
    await setDoc(doc(db, COLLECTION_NAME, userId), {
      ownerId: userId,
      agencyName: settings.agencyName.trim().slice(0, 120) || 'EstateFlow AI',
      adminName: settings.adminName.trim().slice(0, 100) || 'Agency Admin',
      adminRole: settings.adminRole.trim().slice(0, 100),
      officeLocation: settings.officeLocation.trim().slice(0, 160),
      currencyDisplay: 'PKR Cr',
      aiIntentThreshold: Math.max(50, Math.min(100, Number(settings.aiIntentThreshold) || 85)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
