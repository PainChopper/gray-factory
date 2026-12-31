// Cookies, not `localStorage`: a choice kept so holds on every port of one host, so on every board of one computer.

/** The value of the cookie `name` in the text of `document.cookie`. */
export function cookieValue(cookies: string, name: string): string | null {
  const prefix = `${name}=`;
  return cookies.split('; ').find((cookie) => cookie.startsWith(prefix))?.slice(prefix.length) ?? null;
}

/** `null`: there is no such cookie, or the browser forbids cookies. */
export function readCookie(name: string): string | null {
  try {
    return cookieValue(document.cookie, name);
  } catch {
    return null;
  }
}

export function writeCookie(name: string, value: string, days: number): void {
  try {
    document.cookie = `${name}=${value}; path=/; max-age=${days * 86_400}; samesite=lax`;
  } catch {
    // The browser forbids cookies: nothing is kept.
  }
}
