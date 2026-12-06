import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Form, Modal } from 'react-bootstrap';

const COMPLAINT_PRESETS = [
  'Customer complaint received via support email',
  'Policy or terms of service violation reported',
  'Vehicle condition / incorrect RC listing complaint',
  'Repeated cancellations or no-show complaint',
];

const TYPE_LABELS = {
  user: 'User Account',
  booking: 'Booking Record',
  vehicle: 'Vehicle Listing',
};

export default function AdminDeleteModal({ target, onClose, onConfirm, deleting }) {
  const [sendEmail, setSendEmail] = useState(true);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [reason, setReason] = useState('');
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (target) {
      setRecipientEmail(target.email || '');
      setSendEmail(true);
      setReason('Removed following a complaint received regarding policy or service violation.');
      setLocalError('');
    }
  }, [target]);

  if (!target) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanReason = reason.trim();
    const cleanEmail = recipientEmail.trim();

    if (!cleanReason) {
      setLocalError('Please enter a deletion / complaint reason.');
      return;
    }
    if (sendEmail && !cleanEmail) {
      setLocalError('Enter the recipient email address or uncheck the email notice option.');
      return;
    }

    setLocalError('');
    onConfirm({
      reason: cleanReason,
      sendEmail,
      recipientEmail: cleanEmail,
    });
  };

  return (
    <Modal show={Boolean(target)} onHide={deleting ? undefined : onClose} centered>
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton={!deleting}>
          <Modal.Title className="d-flex align-items-center gap-2">
            <Badge bg="danger">Delete</Badge>
            <span>{TYPE_LABELS[target.type] || 'Record'}</span>
          </Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <Alert variant="warning" className="py-2 small">
            <strong>Confirm permanent deletion:</strong> {target.title}
            {target.meta ? ` (${target.meta})` : ''}
          </Alert>

          {localError && (
            <Alert variant="danger" className="py-2 small">
              {localError}
            </Alert>
          )}

          <Form.Group className="mb-3">
            <Form.Check
              type="checkbox"
              id="admin-send-complaint-email"
              label="Send complaint / deletion notice to user's email"
              checked={sendEmail}
              onChange={(e) => setSendEmail(e.target.checked)}
              disabled={deleting}
            />
          </Form.Group>

          {sendEmail && (
            <Form.Group className="mb-3">
              <Form.Label className="small fw-bold">Recipient Email</Form.Label>
              <Form.Control
                type="email"
                placeholder="user@example.com"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                disabled={deleting}
                required={sendEmail}
              />
              <Form.Text className="text-muted">
                {target.email
                  ? 'Pre-filled from account/booking record.'
                  : 'Owner email not stored for this legacy vehicle — enter email if you want to notify them.'}
              </Form.Text>
            </Form.Group>
          )}

          <div className="mb-2">
            <div className="small fw-bold mb-1">Quick Complaint Reasons</div>
            <div className="d-flex flex-wrap gap-1">
              {COMPLAINT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="ai-preset-chip"
                  disabled={deleting}
                  onClick={() => setReason(preset)}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <Form.Group>
            <Form.Label className="small fw-bold">Complaint / Deletion Reason</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              placeholder="Explain why this user, booking, or vehicle is being removed..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={deleting}
              required
            />
          </Form.Group>
        </Modal.Body>

        <Modal.Footer>
          <Button variant="secondary" onClick={onClose} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="danger" type="submit" disabled={deleting}>
            {deleting
              ? 'Deleting...'
              : sendEmail
                ? 'Delete & Send Email'
                : 'Confirm Delete'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
