import { useEffect, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Container,
  Form,
  Nav,
  Navbar,
  ProgressBar,
  Row,
} from 'react-bootstrap';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Footer from './Footer';
import ProfileMenu from './ProfileMenu';
import logo from './logo.png';
import './AiInspectionStudio.css';
import { fileToBase64, getStoredUser, verifyDlWithVision } from '../utils/aiVision';

function verdictBadge(verdict) {
  switch (verdict) {
    case 'verified':
      return 'success';
    case 'needs_review':
      return 'warning';
    default:
      return 'danger';
  }
}

function formatLabel(val) {
  return String(val || 'unknown')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function AiInspectionStudio() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnTo = searchParams.get('returnTo') || '';
  const [user, setUser] = useState(getStoredUser);
  const [dlFilePreview, setDlFilePreview] = useState('');
  const [dlVehicleType, setDlVehicleType] = useState('');
  const [dlLoading, setDlLoading] = useState(false);
  const [dlError, setDlError] = useState('');
  const [dlResult, setDlResult] = useState(null);

  useEffect(() => {
    const syncUser = () => setUser(getStoredUser());
    window.addEventListener('userUpdated', syncUser);
    return () => window.removeEventListener('userUpdated', syncUser);
  }, []);

  const handleDlFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDlError('');
    setDlResult(null);
    try {
      const b64 = await fileToBase64(file);
      setDlFilePreview(b64);
    } catch (err) {
      setDlError(err.message);
    }
  };

  const handleRunDlVerify = async () => {
    if (!dlFilePreview || dlLoading) return;
    setDlLoading(true);
    setDlError('');
    try {
      const res = await verifyDlWithVision({
        imageBase64: dlFilePreview,
        user,
        vehicleType: dlVehicleType || null,
      });
      setDlResult(res);
      setUser(getStoredUser());
    } catch (err) {
      setDlError(
        err?.response?.data?.detail ||
          'Vision AI service unreachable at http://localhost:8000. Start Python ai-service and try again.'
      );
    } finally {
      setDlLoading(false);
    }
  };

  const isAdmin = user?.isAdmin === true;
  const savedDl = user?.dlVerification;

  return (
    <div className="ai-vision-page">
      <Navbar className="navbar" expand="lg">
        <Container>
          <Navbar.Brand as={Link} to="/">
            <img src={logo} alt="Logo" width="90" height="90" className="d-inline-block align-top" />
          </Navbar.Brand>
          <Navbar.Toggle aria-controls="vision-navbar-nav" />
          <Navbar.Collapse id="vision-navbar-nav">
            <Nav className="me-auto">
              <Nav.Link as={Link} to="/" className="fw-bold">
                Home
              </Nav.Link>
              <Nav.Link as={Link} to="/userDetails" className="fw-bold">
                {isAdmin ? 'User Dashboard' : 'Dashboard'}
              </Nav.Link>
              <Nav.Link as={Link} to="/vehicles" className="fw-bold">
                Vehicles
              </Nav.Link>
              <Nav.Link as={Link} to="/my-bookings" className="fw-bold">
                My Bookings
              </Nav.Link>
              {isAdmin && (
                <>
                  <Nav.Link as={Link} to="/admin" className="fw-bold">
                    Admin Dashboard
                  </Nav.Link>
                  <Nav.Link as={Link} to="/admin?tab=inspections" className="fw-bold">
                    Admin Damage Inspection
                  </Nav.Link>
                </>
              )}
            </Nav>
            <ProfileMenu />
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <section className="ai-vision-hero">
        <Container>
          <span className="ai-vision-pill">Customer KYC • Smart Document Verification</span>
          <h1>Customer Driving License Verification</h1>
          <p>
            Verify your Driving License once so your account is approved for instant car and bike bookings.
          </p>
        </Container>
      </section>

      <Container className="ai-vision-container my-4">
        {isAdmin ? (
          <Alert variant="info" className="ai-vision-card">
            <h4 className="mb-2">Administrator Account Detected</h4>
            <p className="mb-3">
              Administrators do not require a Driving License for renting. Vehicle pickup and return damage
              inspections are managed directly inside the Admin Dashboard.
            </p>
            <Button variant="primary" className="ai-vision-btn" onClick={() => navigate('/admin?tab=inspections')}>
              Open Admin Damage Inspection
            </Button>
          </Alert>
        ) : (
          <Row className="g-4">
            <Col lg={5}>
              <Card className="ai-vision-card h-100">
                <Card.Header>
                  <h4 className="mb-0">Upload Driving License</h4>
                </Card.Header>
                <Card.Body>
                  {savedDl?.verified && (
                    <Alert variant="success" className="py-2 small">
                      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
                        <span>
                          <strong>Driving License Verified:</strong> DL #{savedDl.licenseNumber || 'On File'} (
                          {savedDl.confidence || 0}% confidence)
                        </span>
                        <Button
                          variant="success"
                          size="sm"
                          onClick={() => navigate(returnTo || '/vehicles')}
                        >
                          {returnTo ? 'Continue Booking →' : 'Book a Vehicle →'}
                        </Button>
                      </div>
                    </Alert>
                  )}

                  <Form.Group className="mb-3">
                    <Form.Label className="fw-semibold">Vehicle Category Check (Optional)</Form.Label>
                    <Form.Select
                      value={dlVehicleType}
                      onChange={(e) => setDlVehicleType(e.target.value)}
                    >
                      <option value="">Any Vehicle (Car / Bike)</option>
                      <option value="car">Car (Checks LMV eligibility)</option>
                      <option value="bike">Bike / Scooter (Checks MCWG / MCWOG)</option>
                    </Form.Select>
                  </Form.Group>

                  <Form.Group className="mb-3">
                    <Form.Label className="fw-semibold">Driving License Photo</Form.Label>
                    <Form.Control type="file" accept="image/*" onChange={handleDlFileChange} />
                    <Form.Text className="text-muted">
                      Upload clear front-side photo of your Driving License for booking KYC verification.
                    </Form.Text>
                  </Form.Group>

                  {dlFilePreview && (
                    <div className="ai-vision-preview mb-3">
                      <img src={dlFilePreview} alt="Driving license preview" />
                      {dlResult.verdict === 'verified' && dlResult.is_valid_dl && (
                        <Alert variant="success" className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3 mb-0">
                          <span className="small fw-semibold">
                            Driving License verification complete! You can now book any vehicle.
                          </span>
                          <Button
                            variant="success"
                            size="sm"
                            onClick={() => navigate(returnTo || '/vehicles')}
                          >
                            {returnTo ? 'Return to Booking Form →' : 'Browse Vehicles →'}
                          </Button>
                        </Alert>
                      )}
                    </div>
                  )}

                  <Button
                    variant="primary"
                    className="w-100 ai-vision-btn"
                    disabled={!dlFilePreview || dlLoading}
                    onClick={handleRunDlVerify}
                  >
                    {dlLoading ? 'Analyzing Document with Vision AI...' : 'Verify Driving License'}
                  </Button>
                </Card.Body>
              </Card>
            </Col>

            <Col lg={7}>
              <Card className="ai-vision-card h-100">
                <Card.Header>
                  <h4 className="mb-0">AI KYC Verification Report</h4>
                </Card.Header>
                <Card.Body>
                  {dlError && <Alert variant="danger">{dlError}</Alert>}

                  {!dlResult ? (
                    <div className="ai-vision-empty">
                      <p className="mb-1 fw-semibold">Ready for Verification</p>
                      <p className="text-muted small mb-0">
                        Upload your Driving License image and run Vision AI to extract DL number, holder name,
                        expiry date, vehicle classes, and glare/blur quality checks.
                      </p>
                    </div>
                  ) : (
                    <div>
                      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                        <Badge bg={verdictBadge(dlResult.verdict)} className="fs-6">
                          {formatLabel(dlResult.verdict)}
                        </Badge>
                        <span className="small text-muted">
                          AI Document Scan • {dlResult.latency_ms} ms • {dlResult.image_meta?.processed_size} (
                          {dlResult.image_meta?.kb} KB)
                        </span>
                      </div>

                      <div className="mb-3">
                        <div className="d-flex justify-content-between small fw-semibold mb-1">
                          <span>AI Confidence Score</span>
                          <span>{dlResult.confidence}%</span>
                        </div>
                        <ProgressBar
                          now={dlResult.confidence}
                          variant={dlResult.confidence >= 75 ? 'success' : 'warning'}
                        />
                      </div>

                      <Row className="g-2 mb-3">
                        <Col sm={6}>
                          <div className="ai-kv-box">
                            <div className="ai-kv-label">Valid DL Document</div>
                            <div className="ai-kv-val">{dlResult.is_valid_dl ? 'Yes' : 'No'}</div>
                          </div>
                        </Col>
                        <Col sm={6}>
                          <div className="ai-kv-box">
                            <div className="ai-kv-label">License Number</div>
                            <div className="ai-kv-val">{dlResult.license_number || 'Not clearly visible'}</div>
                          </div>
                        </Col>
                        <Col sm={6}>
                          <div className="ai-kv-box">
                            <div className="ai-kv-label">Holder Name</div>
                            <div className="ai-kv-val">
                              {dlResult.holder_name || 'Not readable'}{' '}
                              {dlResult.name_match !== 'unknown' && (
                                <Badge bg={dlResult.name_match === 'matched' ? 'success' : 'secondary'}>
                                  {dlResult.name_match}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </Col>
                        <Col sm={6}>
                          <div className="ai-kv-box">
                            <div className="ai-kv-label">Expiry &amp; Classes</div>
                            <div className="ai-kv-val">
                              {dlResult.expiry_date || 'N/A'} •{' '}
                              {dlResult.vehicle_classes?.length ? dlResult.vehicle_classes.join(', ') : 'N/A'}
                            </div>
                          </div>
                        </Col>
                      </Row>

                      <Alert variant="light" className="border mb-2">
                        <strong>Summary:</strong> {dlResult.summary}
                      </Alert>

                      {dlResult.issues?.length > 0 && (
                        <div className="small text-danger">
                          <strong>Issues Flagged:</strong>
                          <ul className="mb-0 mt-1">
                            {dlResult.issues.map((issue, idx) => (
                              <li key={idx}>{issue}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {dlResult.verdict === 'verified' && dlResult.is_valid_dl && (
                        <Alert variant="success" className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3 mb-0">
                          <span className="small fw-semibold">
                            Driving License verification complete! You can now book any vehicle.
                          </span>
                          <Button
                            variant="success"
                            size="sm"
                            onClick={() => navigate(returnTo || '/vehicles')}
                          >
                            {returnTo ? 'Return to Booking Form →' : 'Browse Vehicles →'}
                          </Button>
                        </Alert>
                      )}
                    </div>
                  )}
                </Card.Body>
              </Card>
            </Col>
          </Row>
        )}
      </Container>

      <Footer />
    </div>
  );
}
