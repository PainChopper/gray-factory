const KEY = 'gray-factory.show-all-links';
const ON = 'on';

/** The `Show all links` check box of the ticket tree: one for all tasks, kept in the browser. Off when the storage is closed or holds anything else. */
export function readShowAllLinks(): boolean {
  try {
    return localStorage.getItem(KEY) === ON;
  } catch {
    return false;
  }
}

export function saveShowAllLinks(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? ON : 'off');
  } catch {
    // Without the storage the choice lasts while the page is open.
  }
}
