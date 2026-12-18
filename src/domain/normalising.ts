import type {
  ClassificationResult,
  DerivedStatus,
  OosConclusion,
} from '../types/qc';
import { isEmptyToken } from './parsing';

/**
 * Rule: Derives status strictly from OPEN/CLOSURE cell text:
 * "closed" (case-insensitive) -> "Closed", "open" -> "Open", else "Status not recorded".
 */
export function normalizeStatus(raw: string): DerivedStatus {
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === 'closed') return 'Closed';
  if (cleaned === 'open') return 'Open';
  return 'Status not recorded';
}

/**
 * Rule: Normalizes OOS TYPE strictly from entered text:
 * "valid" -> "Valid", "invalid" -> "Invalid", otherwise "Not recorded".
 */
export function normalizeOosType(raw: string): OosConclusion {
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === 'valid') return 'Valid';
  if (cleaned === 'invalid') return 'Invalid';
  return 'Not recorded';
}

/**
 * Rule: Matches a classification field (STAGE, Market, TYPE OF ERROR) case-insensitively
 * (trimmed, collapsed spaces) against its controlled master list.
 * Empty tokens map to "Not recorded"; unrecognized non-empty values map to
 * "Unclassified (as entered)" with the original raw text preserved.
 */
export function classifyMasterValue(
  raw: string,
  masterList: readonly string[],
): ClassificationResult {
  if (isEmptyToken(raw)) {
    return {
      category: 'Not recorded',
      isUnclassified: false,
      rawValue: '',
    };
  }

  const trimmed = raw.trim();
  const normalized = trimmed.toLowerCase().replace(/\s+/g, ' ');

  for (const canonical of masterList) {
    if (canonical.toLowerCase().replace(/\s+/g, ' ') === normalized) {
      return {
        category: canonical,
        isUnclassified: false,
        rawValue: trimmed,
      };
    }
  }

  return {
    category: 'Unclassified (as entered)',
    isUnclassified: true,
    rawValue: trimmed,
  };
}
