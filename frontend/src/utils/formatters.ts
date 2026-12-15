import { format, formatDistanceToNow } from 'date-fns';

export const formatCurrency = (amountInCents: number, currency: string = 'USD') => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(amountInCents / 100);
};

export const formatDateTime = (dateString: string | null | undefined): string => {
  if (!dateString) return '-';
  try {
    return new Date(dateString).toLocaleString('en-US', {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
  } catch (e) {
    return '-';
  }
};

export const formatDate = (dateString: string | null | undefined): string => {
  if (!dateString) return '-';
  try {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric', month: 'short', day: 'numeric'
    });
  } catch (e) {
    return '-';
  }
};

export const formatNumber = (num: number | null | undefined): string => {
  if (num === null || num === undefined) return '-';
  return new Intl.NumberFormat('en-US').format(num);
};

export const formatPercent = (value: number | null | undefined, decimals: number = 1): string => {
  if (value === null || value === undefined) return '-';
  return `${(value).toFixed(decimals)}%`;
};

/**
 * Standardizes operation age display for items 136.
 * "12 sec", "4 min", "1h 12m", "2d 4h"
 */
export const formatAge = (
  startStr: string | null | undefined,
  endStr?: string | null | undefined
): string => {
  if (!startStr) return 'Unknown';
  
  const start = new Date(startStr);
  if (isNaN(start.getTime())) return 'Unknown';

  const end = endStr ? new Date(endStr) : new Date();
  if (endStr && isNaN(end.getTime())) return 'Unknown';

  // Do not display a negative duration if the timestamp is in the future.
  const diffMs = end.getTime() - start.getTime();
  if (diffMs < 0) return 'Unknown';

  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) {
    return `${diffSec} sec`;
  }

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return `${diffMin} min`;
  }

  const diffHour = Math.floor(diffMin / 60);
  const remainingMin = diffMin % 60;
  if (diffHour < 24) {
    return `${diffHour}h ${remainingMin}m`;
  }

  const diffDay = Math.floor(diffHour / 24);
  const remainingHour = diffHour % 24;
  return `${diffDay}d ${remainingHour}h`;
};

const toValidDate = (value: unknown): Date | null => {
  if (value === null || value === undefined || value === '') return null;
  const date = value instanceof Date ? value : new Date(value as string | number);
  return Number.isNaN(date.getTime()) ? null : date;
};

/**
 * Safely formats a relative timestamp without throwing RangeError on missing or malformed dates.
 */
export const safeFormatDistanceToNow = (value: unknown, fallback = 'Unknown time'): string => {
  const date = toValidDate(value);
  if (!date) return fallback;
  try {
    return formatDistanceToNow(date, { addSuffix: true });
  } catch {
    return fallback;
  }
};

/**
 * Safely formats a date using a date-fns pattern without throwing RangeError on invalid dates.
 */
export const safeFormatDate = (value: unknown, pattern: string, fallback = '-'): string => {
  const date = toValidDate(value);
  if (!date) return fallback;
  try {
    return format(date, pattern);
  } catch {
    return fallback;
  }
};
