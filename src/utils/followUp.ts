import type { LeadStatus } from '../types';

export type FollowUpTone = 'overdue' | 'today' | 'upcoming' | 'none';

export interface FollowUpState {
  tone: FollowUpTone;
  label: string;
  shortLabel: string;
  daysDiff: number;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDateMs(dateStr: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const dt = new Date(year, month, day, 0, 0, 0, 0);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.getTime();
}

export function getFollowUpState(
  followUpDate?: string,
  status?: LeadStatus
): FollowUpState {
  if (!followUpDate || status === 'Closed') {
    return { tone: 'none', label: '', shortLabel: '', daysDiff: 0 };
  }

  const targetMs = parseLocalDateMs(followUpDate);
  if (targetMs === null) {
    return { tone: 'none', label: '', shortLabel: '', daysDiff: 0 };
  }

  const today = new Date();
  const todayMs = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
    0,
    0,
    0,
    0
  ).getTime();

  const daysDiff = Math.round((targetMs - todayMs) / 86_400_000);
  const formatted = new Date(targetMs).toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'short',
  });

  if (daysDiff < 0) {
    const overdueDays = Math.abs(daysDiff);
    return {
      tone: 'overdue',
      label: `Overdue · ${overdueDays}d`,
      shortLabel: `${overdueDays}d late`,
      daysDiff,
    };
  }

  if (daysDiff === 0) {
    return {
      tone: 'today',
      label: 'Due Today',
      shortLabel: 'Today',
      daysDiff: 0,
    };
  }

  return {
    tone: 'upcoming',
    label: `Due ${formatted}`,
    shortLabel: formatted,
    daysDiff,
  };
}
