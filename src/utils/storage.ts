/**
 * Storage utility for Recent Searches and User Preferences.
 * All booking/ticketing persistence has been permanently removed.
 */

export interface RecentSearch {
  id: string;
  from: string;
  to: string;
  timestamp: string;
}

const STORAGE_KEY_RECENT_SEARCHES = 'sl_bus_recent_searches_v1';

export const getRecentSearches = (): RecentSearch[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_RECENT_SEARCHES);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error('Failed to parse recent searches', e);
  }

  // Pre-seed a few realistic Sri Lankan passenger searches for instant usability
  const initialSearches: RecentSearch[] = [
    { id: 'rs-1', from: 'Akuressa', to: 'Colombo', timestamp: new Date().toISOString() },
    { id: 'rs-2', from: 'Tangalle', to: 'Jaffna', timestamp: new Date().toISOString() },
    { id: 'rs-3', from: 'Matara', to: 'Colombo', timestamp: new Date().toISOString() },
    { id: 'rs-4', from: 'Negombo', to: 'Kataragama', timestamp: new Date().toISOString() }
  ];

  try {
    localStorage.setItem(STORAGE_KEY_RECENT_SEARCHES, JSON.stringify(initialSearches));
  } catch (e) {
    // Ignore storage quota
  }

  return initialSearches;
};

export const saveRecentSearch = (from: string, to: string): RecentSearch[] => {
  if (!from.trim() && !to.trim()) return getRecentSearches();

  const current = getRecentSearches();
  // Avoid exact duplicates
  const filtered = current.filter(
    (s) => !(s.from.toLowerCase() === from.toLowerCase().trim() && s.to.toLowerCase() === to.toLowerCase().trim())
  );

  const newEntry: RecentSearch = {
    id: `rs-${Date.now()}`,
    from: from.trim(),
    to: to.trim(),
    timestamp: new Date().toISOString()
  };

  const updated = [newEntry, ...filtered].slice(0, 8); // Keep top 8 recent searches
  try {
    localStorage.setItem(STORAGE_KEY_RECENT_SEARCHES, JSON.stringify(updated));
  } catch (e) {
    console.error('Failed to save recent search', e);
  }
  return updated;
};

export const removeRecentSearch = (id: string): RecentSearch[] => {
  const current = getRecentSearches();
  const updated = current.filter((s) => s.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY_RECENT_SEARCHES, JSON.stringify(updated));
  } catch (e) {
    console.error('Failed to remove recent search', e);
  }
  return updated;
};

export const clearRecentSearches = (): void => {
  try {
    localStorage.removeItem(STORAGE_KEY_RECENT_SEARCHES);
  } catch (e) {
    console.error('Failed to clear recent searches', e);
  }
};

const STORAGE_KEY_ONBOARDED = 'lankabus_go_onboarded_v1';

export const hasSeenWelcome = (): boolean => {
  try {
    return localStorage.getItem(STORAGE_KEY_ONBOARDED) === 'true';
  } catch {
    return false;
  }
};

export const markWelcomeSeen = (): void => {
  try {
    localStorage.setItem(STORAGE_KEY_ONBOARDED, 'true');
  } catch {
    // Ignore storage quota
  }
};

export const resetWelcomeSeen = (): void => {
  try {
    localStorage.removeItem(STORAGE_KEY_ONBOARDED);
  } catch {
    // Ignore storage errors
  }
};
