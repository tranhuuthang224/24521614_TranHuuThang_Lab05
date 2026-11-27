import { useEffect, useRef } from 'react';
import { ShieldAlert, Check, X } from 'lucide-react';
import '../styles/ChatWorkspace.css';

/**
 * Native HTML5 <dialog> Human-in-the-Loop Consent Gate for mutating WebMCP tools.
 * Uses showModal() so browser handles inert background, focus trap, and Escape dismissal.
 */
export function ConsentDialog({ pendingRequest, onApprove, onDeny }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (pendingRequest && !dialog.open) {
      dialog.showModal();
    } else if (!pendingRequest && dialog.open) {
      dialog.close();
    }
  }, [pendingRequest]);

  return (
    <dialog
      ref={dialogRef}
      className="consent-dialog"
      aria-labelledby="consent-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onDeny();
      }}
    >
      <div className="consent-dialog-body">
        <header className="consent-dialog-header">
          <ShieldAlert size={22} aria-hidden="true" />
          <h3 id="consent-dialog-title">
            WebMCP Human-in-the-Loop Consent Required
          </h3>
        </header>

        <p className="consent-warning">
          An AI agent requested permission to execute mutating tool{' '}
          <code>{pendingRequest?.toolName || 'sendSupportMessage'}</code>.
          Review the payload carefully before approving.
        </p>

        <dl className="consent-payload">
          <div>
            <dt>Target Room</dt>
            <dd>{pendingRequest?.roomId}</dd>
          </div>
          <div>
            <dt>Message Content</dt>
            <dd>{pendingRequest?.message}</dd>
          </div>
        </dl>

        <div className="consent-actions">
          <button
            type="button"
            className="consent-deny-btn"
            onClick={onDeny}
            autoFocus
          >
            <X size={16} aria-hidden="true" />
            <span>Reject</span>
          </button>
          <button
            type="button"
            className="consent-approve-btn"
            onClick={onApprove}
          >
            <Check size={16} aria-hidden="true" />
            <span>Approve &amp; Post</span>
          </button>
        </div>
      </div>
    </dialog>
  );
}

export default ConsentDialog;
