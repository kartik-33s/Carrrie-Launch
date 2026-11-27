import {beforeEach, describe, expect, it, vi} from 'vitest';
import {
  VISITOR_ID_STORAGE_KEY,
  getOrCreateVisitorId,
  isValidUuid,
} from '../services/visitorIdentity';

describe('visitorIdentity', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('generates and stores a valid UUID v4 in localStorage on first visit', () => {
    const id = getOrCreateVisitorId();

    expect(isValidUuid(id)).toBe(true);
    expect(window.localStorage.getItem(VISITOR_ID_STORAGE_KEY)).toBe(id);
  });

  it('returns the exact persisted anonymous UUID across subsequent calls', () => {
    const first = getOrCreateVisitorId();
    const second = getOrCreateVisitorId();

    expect(second).toBe(first);
  });

  it('replaces non-UUID values (such as an email) with a fresh anonymous UUID', () => {
    window.localStorage.setItem(VISITOR_ID_STORAGE_KEY, 'student@college.edu');

    const id = getOrCreateVisitorId();

    expect(id).not.toBe('student@college.edu');
    expect(isValidUuid(id)).toBe(true);
    expect(window.localStorage.getItem(VISITOR_ID_STORAGE_KEY)).toBe(id);
  });

  it('returns a valid UUID fallback if localStorage access throws', () => {
    const getItemSpy = vi
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('Storage blocked');
      });

    const id = getOrCreateVisitorId();
    expect(isValidUuid(id)).toBe(true);

    getItemSpy.mockRestore();
  });
});
