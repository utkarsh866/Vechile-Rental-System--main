import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Col, Form, ProgressBar, Row, Table } from 'react-bootstrap';
import {
  attachInspectionToBooking,
  fileToBase64,
  getStoredUser,
  inspectDamageWithVision,
} from '../utils/aiVision';

function verdictBadge(verdict) {
  switch (verdict) {
    case 'cleared':
      return 'success';
    case 'minor_notes':
      return 'warning';
    default:
      return 'danger';
  }
}

function severityBadge(severity) {
  switch (severity) {
    case 'none':
      return 'success';
    case 'minor':
      return 'warning';
    case 'moderate':
    case 'severe':
      return 'danger';
    default:
      return 'secondary';
  }
}

function formatLabel(val) {
  return String(val || 'unknown')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function AdminDamageInspection({
  bookings = [],
  vehicles = [],
  initialBookingId = '',
  onInspectionSaved,
}) {
  const [compareMode, setCompareMode] = useState(false);
  const [stage, setStage] = useState('preTrip');
  const [selectedBookingId, setSelectedBookingId] = useState(initialBookingId);
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [beforePreview, setBeforePreview] = useState('');
  const [afterPreview, setAfterPreview] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState(null);

  useEffect(() => {
    if (initialBookingId) {
      setSelectedBookingId(initialBookingId);
    } else if (!selectedBookingId && bookings.length > 0) {
      setSelectedBookingId(bookings[0]._id);
    }
  }, [initialBookingId, bookings, selectedBookingId]);

  const selectedBooking = bookings.find((b) => b._id === selectedBookingId) || null;
  const selectedVehicle = vehicles.find((v) => v._id === selectedVehicleId) || null;
  const targetVehicleName =
    selectedBooking?.vehicleId?.description || selectedVehicle?.description || null;

  const handlePickImage = async (setter, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setResult(null);
    setSaveNotice(null);
    try {
      const b64 = await fileToBase64(file);
      setter(b64);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRunInspection = async () => {
    if (!afterPreview || loading) return;
    if (compareMode && !beforePreview) {
      setError('Upload both Pickup (Before) and Return (After) photos to compare.');
      return;
    }

    setLoading(true);
    setError('');
    setSaveNotice(null);
    try {
      const res = await inspectDamageWithVision({
        imageBase64: afterPreview,
        beforeImageBase64: compareMode ? beforePreview : null,
        stage: compareMode ? 'post_trip_compare' : stage,
        vehicleName: targetVehicleName,
        user: getStoredUser(),
      });
      setResult(res);
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          'Vision AI service unreachable at http://localhost:8000 (or admin authorization missing).'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSaveReport = async () => {
    if (!selectedBookingId || !result || saving) return;
    setSaving(true);
    setSaveNotice(null);
    try {
      await attachInspectionToBooking({
        bookingId: selectedBookingId,
        stage: compareMode ? 'postTrip' : stage,
        result,
      });
      setSaveNotice({
        variant: 'success',
        text: `Saved ${compareMode || stage === 'postTrip' ? 'Post-Ride Return' : 'Pre-Ride Pickup'} inspection report to booking.`,
      });
      if (onInspectionSaved) {
        await onInspectionSaved();
      }
    } catch (err) {
      setSaveNotice({
        variant: 'danger',
        text: err?.response?.data?.message || 'Could not save inspection to booking.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Row className="g-4">
      <Col lg={5}>
        <Card className="h-100">
          <Card.Header>
            <h3 className="mb-0">Admin Vehicle Damage Analyzer</h3>
          </Card.Header>
          <Card.Body>
            <p className="text-muted small mb-3">
              Admin-only AI Vision inspector to verify vehicle pickup/return photos,
              detect new ride damage, estimate repair costs, and attach official audit reports to customer bookings.
            </p>

            <Form.Check
              type="switch"
              id="admin-compare-before-after"
              label="Compare Pickup (Before) vs Return (After)"
              checked={compareMode}
              onChange={(e) => {
                setCompareMode(e.target.checked);
                if (e.target.checked) setStage('postTrip');
                setResult(null);
                setError('');
              }}
              className="mb-3 fw-semibold"
            />

            <Form.Group className="mb-3">
              <Form.Label className="small fw-bold">Select Customer Booking to Attach Report</Form.Label>
              <Form.Select
                value={selectedBookingId}
                onChange={(e) => setSelectedBookingId(e.target.value)}
              >
                <option value="">Standalone Fleet Check (No Booking Selected)</option>
                {bookings.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.vehicleId?.description || 'Vehicle'} — {b.userId?.username || 'User'} (#
                    {String(b._id).slice(-6)} • {b.status})
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            {!selectedBookingId && vehicles.length > 0 && (
              <Form.Group className="mb-3">
                <Form.Label className="small fw-bold">Fleet Vehicle (Optional)</Form.Label>
                <Form.Select
                  value={selectedVehicleId}
                  onChange={(e) => setSelectedVehicleId(e.target.value)}
                >
                  <option value="">Any Vehicle</option>
                  {vehicles.map((v) => (
                    <option key={v._id} value={v._id}>
                      {v.description} (RC: {v.detail})
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            )}

            {!compareMode && (
              <Form.Group className="mb-3">
                <Form.Label className="small fw-bold">Inspection Stage</Form.Label>
                <Form.Select value={stage} onChange={(e) => setStage(e.target.value)}>
                  <option value="preTrip">Pre-Ride Handover Inspection</option>
                  <option value="postTrip">Post-Ride Return Inspection</option>
                </Form.Select>
              </Form.Group>
            )}

            {compareMode && (
              <Form.Group className="mb-3">
                <Form.Label className="small fw-bold">1. Pickup Baseline Photo (Before)</Form.Label>
                <Form.Control
                  type="file"
                  accept="image/*"
                  onChange={(e) => handlePickImage(setBeforePreview, e)}
                />
                {beforePreview && (
                  <div className="ai-vision-preview mt-2">
                    <img src={beforePreview} alt="Pickup baseline preview" />
                  </div>
                )}
              </Form.Group>
            )}

            <Form.Group className="mb-3">
              <Form.Label className="small fw-bold">
                {compareMode ? '2. Return Photo (After)' : 'Vehicle Exterior Photo'}
              </Form.Label>
              <Form.Control
                type="file"
                accept="image/*"
                onChange={(e) => handlePickImage(setAfterPreview, e)}
              />
              {afterPreview && (
                <div className="ai-vision-preview mt-2">
                  <img src={afterPreview} alt="Vehicle inspection preview" />
                </div>
              )}
            </Form.Group>

            <Button
              variant="primary"
              className="w-100"
              disabled={!afterPreview || (compareMode && !beforePreview) || loading}
              onClick={handleRunInspection}
            >
              {loading ? 'Analyzing Vehicle Damage...' : 'Run AI Damage Inspection'}
            </Button>
          </Card.Body>
        </Card>
      </Col>

      <Col lg={7}>
        <Card className="h-100">
          <Card.Header>
            <h3 className="mb-0">Inspection Assessment Report</h3>
          </Card.Header>
          <Card.Body>
            {error && <Alert variant="danger">{error}</Alert>}
            {saveNotice && <Alert variant={saveNotice.variant}>{saveNotice.text}</Alert>}

            {!result ? (
              <div className="p-4 text-center rounded border bg-light">
                <p className="fw-semibold mb-1">No Damage Scan Run Yet</p>
                <p className="text-muted small mb-0">
                  Select a customer booking or fleet vehicle and upload pickup/return photos to analyze
                  scratches, dents, broken glass/lights, Condition Score (0–100), and repair estimates.
                </p>
              </div>
            ) : (
              <div>
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                  <div className="d-flex flex-wrap gap-2">
                    <Badge bg={verdictBadge(result.verdict)} className="fs-6">
                      {formatLabel(result.verdict)}
                    </Badge>
                    {result.comparison_mode && (
                      <Badge bg={result.new_damage_detected ? 'danger' : 'success'} className="fs-6">
                        {result.new_damage_detected ? 'New Ride Damage Detected' : 'No New Damage'}
                      </Badge>
                    )}
                  </div>
                  <span className="small text-muted">
                    AI Vision Scan • {result.latency_ms} ms
                  </span>
                </div>

                <div className="mb-3">
                  <div className="d-flex justify-content-between small fw-semibold mb-1">
                    <span>Vehicle Condition Score</span>
                    <span>{result.condition_score} / 100</span>
                  </div>
                  <ProgressBar
                    now={result.condition_score}
                    variant={
                      result.condition_score >= 80
                        ? 'success'
                        : result.condition_score >= 50
                          ? 'warning'
                          : 'danger'
                    }
                  />
                </div>

                <Row className="g-2 mb-3">
                  <Col sm={4}>
                    <div className="p-2 border rounded bg-light">
                      <div className="small text-muted text-uppercase fw-bold">Vehicle</div>
                      <div className="fw-semibold">{formatLabel(result.vehicle_detected)}</div>
                    </div>
                  </Col>
                  <Col sm={4}>
                    <div className="p-2 border rounded bg-light">
                      <div className="small text-muted text-uppercase fw-bold">Severity</div>
                      <div>
                        <Badge bg={severityBadge(result.overall_severity)}>
                          {formatLabel(result.overall_severity)}
                        </Badge>
                      </div>
                    </div>
                  </Col>
                  <Col sm={4}>
                    <div className="p-2 border rounded bg-light">
                      <div className="small text-muted text-uppercase fw-bold">Est. Repair</div>
                      <div className="fw-semibold">{result.estimated_repair_inr}</div>
                    </div>
                  </Col>
                </Row>

                <Alert variant="light" className="border mb-3">
                  <strong>AI Assessment:</strong> {result.summary}
                </Alert>

                {result.damages?.length > 0 && (
                  <Table striped bordered hover responsive size="sm" className="mb-3">
                    <thead>
                      <tr>
                        <th>Part</th>
                        <th>Issue</th>
                        <th>Severity</th>
                        <th>Location</th>
                        {result.comparison_mode && <th>New?</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {result.damages.map((d, idx) => (
                        <tr key={idx}>
                          <td>{d.part}</td>
                          <td>{d.issue}</td>
                          <td>
                            <Badge bg={severityBadge(d.severity)}>{formatLabel(d.severity)}</Badge>
                          </td>
                          <td>{formatLabel(d.location)}</td>
                          {result.comparison_mode && (
                            <td>
                              <Badge bg={d.is_new_damage ? 'danger' : 'secondary'}>
                                {d.is_new_damage ? 'New' : 'Existing'}
                              </Badge>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                )}

                {selectedBookingId && (
                  <Button variant="primary" size="sm" disabled={saving} onClick={handleSaveReport}>
                    {saving
                      ? 'Saving Report...'
                      : `Save ${compareMode || stage === 'postTrip' ? 'Post-Ride Return' : 'Pre-Ride Pickup'} Report to Booking`}
                  </Button>
                )}
              </div>
            )}
          </Card.Body>
        </Card>
      </Col>
    </Row>
  );
}
