// Expat Deadline Vault engine — fully on-device. No network, no advice:
// dates, alert windows and generic renewal checklists only. The user
// confirms document type and expiry; nothing is inferred as legal fact.
import type { DocRecord } from './core';

export const DEADLINE_TYPES = [
  'visa', 'emiratesId', 'passport', 'ejari', 'insurance', 'drivingLicence', 'other',
] as const;
export type DeadlineType = typeof DEADLINE_TYPES[number];

export type AlertLevel = 'expired' | 'd7' | 'd30' | 'd90' | 'ok';
export interface DeadlineInfo {
  doc: DocRecord; type: DeadlineType; daysLeft: number; level: AlertLevel;
  checklist: string[]; doneCount: number;
}

const DETECT: [DeadlineType, string[]][] = [
  ['emiratesId', ['emirates id', 'emirates identity', 'eid']],
  ['passport', ['passport']],
  ['ejari', ['ejari', 'tenancy contract', 'tenancy']],
  ['drivingLicence', ['driving licence', 'driving license', 'driving permit']],
  ['insurance', ['insurance', 'policy number', 'medical insurance', 'vehicle insurance']],
  ['visa', ['residence visa', 'visa', 'residence permit', 'entry permit']],
];
/** Suggest a deadline type from filename + text. Local keyword match only. */
export function detectDeadlineType(sourceName: string, text = ''): DeadlineType {
  const hay = (sourceName + ' ' + text.slice(0, 4000)).toLowerCase();
  for (const [type, words] of DETECT) if (words.some(w => hay.includes(w))) return type;
  return 'other';
}

export function daysUntil(expiryDate: string, today = new Date()): number {
  return Math.floor((new Date(expiryDate + 'T00:00:00').getTime() -
    new Date(today.toDateString()).getTime()) / 86400000);
}
export function alertLevel(daysLeft: number): AlertLevel {
  return daysLeft < 0 ? 'expired' : daysLeft <= 7 ? 'd7'
    : daysLeft <= 30 ? 'd30' : daysLeft <= 90 ? 'd90' : 'ok';
}

/** Generic renewal checklists (item ids; labels come from i18n keys chk_<id>). */
export const CHECKLISTS: Record<DeadlineType, string[]> = {
  visa: ['passportCopy', 'photo', 'medicalTest', 'emiratesIdCopy', 'sponsorDocs', 'fees'],
  emiratesId: ['passportCopy', 'visaCopy', 'photo', 'typingCentre', 'fees'],
  passport: ['oldPassport', 'photo', 'addressProof', 'appointment', 'fees'],
  ejari: ['tenancyContract', 'landlordDocs', 'emiratesIdCopy', 'dewa', 'fees'],
  insurance: ['policyCopy', 'emiratesIdCopy', 'vehicleReg', 'compareQuotes', 'fees'],
  drivingLicence: ['emiratesIdCopy', 'eyeTest', 'photo', 'finesCleared', 'fees'],
  other: ['docCopy', 'idCopy', 'appointment', 'fees'],
};

/** All dated documents as deadlines, most urgent first. Family grouping is
 *  by the free-text familyMember label stored inside the encrypted record. */
export function deadlineBoard(docs: DocRecord[], today = new Date()): DeadlineInfo[] {
  return docs.filter(d => d.expiryDate && !Number.isNaN(Date.parse(d.expiryDate + 'T00:00:00'))).map(doc => {
    const type = DEADLINE_TYPES.includes(doc.deadlineType as DeadlineType)
      ? doc.deadlineType as DeadlineType
      : detectDeadlineType(doc.sourceName, doc.chunks.join(' '));
    const daysLeft = daysUntil(doc.expiryDate!, today);
    const checklist = CHECKLISTS[type] ?? CHECKLISTS.other;
    return { doc, type, daysLeft, level: alertLevel(daysLeft), checklist,
      doneCount: checklist.filter(c => doc.checklistDone?.includes(c)).length };
  }).sort((a, b) => a.daysLeft - b.daysLeft);
}
export const needsAlert = (d: DeadlineInfo) => d.level !== 'ok';
