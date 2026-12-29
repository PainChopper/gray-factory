import type { BoardAddress } from '../boardAddress';

interface AddressMissProps {
  address: BoardAddress;
  onDismiss: () => void;
}

/** Over the page, also over a ticket window: the number in the address of the page is not on the board. */
export function AddressMiss({ address, onDismiss }: AddressMissProps) {
  return (
    <div className="msg address-miss" role="status">
      <span>There is no {address.kind === 'task' ? `task #${address.taskId}` : `ticket ${address.ticketId}`} on this board.</span>
      <button type="button" className="btn ghost dlg-btn" aria-label="Dismiss" onClick={onDismiss}>
        &times;
      </button>
    </div>
  );
}
