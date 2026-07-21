export function sanitizeUser<T extends { password?: string }>(user: T) {
  const { password: _password, ...safe } = user;
  return safe;
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

export function getPagination(page = 1, limit = 30) {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(100, Math.max(1, limit));
  return {
    page: safePage,
    limit: safeLimit,
    skip: (safePage - 1) * safeLimit,
  };
}

/**
 * MongoDB + Prisma: unset optional fields are not matched by `{ field: null }`.
 * Active members have leftAt unset (or explicitly null after re-join).
 */
export const activeMemberFilter = {
  OR: [{ leftAt: { isSet: false as const } }, { leftAt: null }],
};
