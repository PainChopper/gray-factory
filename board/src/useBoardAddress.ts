import { useEffect, useState } from 'react';
import { isBareHash, parseAddress, type BoardAddress } from './boardAddress';

interface Asked {
  address: BoardAddress;
  /** The address of what was open when this one was asked for. */
  over: string;
}

/**
 * Keeps the address of the page equal to `shown`, the address of what is open. `waiting` is an address that came from
 * outside, with the page or into the open tab, and has not been opened yet; the page stays at it until `settle` is
 * called or something else is opened by hand. `dropTicket` is called when the reader leaves a bare `#` in the open tab,
 * `onAsked` when an address comes into the open tab: what lies over the board has to leave then.
 */
export function useBoardAddress(shown: string, dropTicket: () => void, onAsked: () => void) {
  const [asked, setAsked] = useState<Asked | null>(() => {
    const address = parseAddress(window.location.hash);
    return address && { address, over: shown };
  });
  const waiting = asked !== null && asked.over === shown ? asked.address : null;
  if (asked !== null && waiting === null) setAsked(null);

  // After every render: a careless spelling of what is already open changes nothing but the address.
  useEffect(() => {
    if (waiting === null) writeAddress(shown);
  });

  useEffect(() => {
    const onChange = (event: HashChangeEvent) => {
      // Not `location.hash`: the effect above may have rewritten it before the event has come.
      const address = parseAddress(new URL(event.newURL).hash);
      setAsked(address && { address, over: shown });
      if (address !== null) {
        onAsked();
        return;
      }
      // Written back first: with a ticket dropped, the next render puts the address of what is left.
      writeAddress(shown);
      if (isBareHash(event.newURL)) dropTicket();
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, [shown, dropTicket, onAsked]);

  return { waiting, settle: () => setAsked(null) };
}

/** Adds no entry to the history: the back button of the browser leaves the board. */
function writeAddress(shown: string) {
  if (window.location.hash === shown) return;
  window.history.replaceState(window.history.state, '', shown || window.location.pathname + window.location.search);
}
