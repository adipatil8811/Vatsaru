export const QUOTA_EXCEEDED_EVENT = 'gmp-quota-exceeded';

export function isQuotaError(err: unknown): boolean {
  const text =
    err instanceof Error
      ? `${err.name} ${err.message}`
      : typeof err === 'string'
        ? err
        : JSON.stringify(err ?? '');

  return (
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('OverQuotaMapError') ||
    text.includes('QuotaExceededError') ||
    text.includes('429')
  );
}

export function notifyQuotaExceededIfApplicable(err: unknown): boolean {
  if (isQuotaError(err)) {
    window.dispatchEvent(new CustomEvent(QUOTA_EXCEEDED_EVENT));
    return true;
  }
  return false;
}
