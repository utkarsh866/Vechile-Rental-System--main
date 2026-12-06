import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Container, Form, Button, Card, Row, Col, Alert } from 'react-bootstrap';
import { Navbar, Nav } from 'react-bootstrap';
import logo from './logo.png';
import './BookingForm.css';
import Footer from './Footer';
import { Preloader } from './Preloader';
import ProfileMenu from './ProfileMenu';
import { getAuthHeaders, getStoredUser, getVehicleOwnerInfo } from '../utils/authHeaders';
import { resolveVehicleImageUrl } from '../utils/firebaseStorage';

function formatTimestamp(dateStr, timeStr) {
  if (!dateStr || !timeStr) return '';
  const dt = new Date(`${dateStr}T${timeStr}:00`);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function formatDuration(diffMs) {
  const totalMinutes = Math.max(0, Math.round(diffMs / 60000));
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const mins = totalMinutes % 60;
  const parts = [];
  if (days > 0) parts.push(`${days} ${days === 1 ? 'day' : 'days'}`);
  if (hours > 0) parts.push(`${hours} ${hours === 1 ? 'hr' : 'hrs'}`);
  if (mins > 0 && days === 0) parts.push(`${mins} min`);
  return parts.join(' ') || '0 min';
}

function BookingForm() {
  const { vehicleId } = useParams();
  const navigate = useNavigate();
  const [vehicle, setVehicle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [formError, setFormError] = useState(null);
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('');
  const [totalDays, setTotalDays] = useState(0);
  const [durationLabel, setDurationLabel] = useState('');
  const [totalAmount, setTotalAmount] = useState(0);
  const [userId, setUserId] = useState('');
  const [waitingMessage, setWaitingMessage] = useState('');
  const [isDlVerified, setIsDlVerified] = useState(() => {
    try {
      const u = JSON.parse(localStorage.getItem('user') || 'null');
      return Boolean(u?.isAdmin) || Boolean(u?.dlVerification?.verified);
    } catch {
      return false;
    }
  });
  const [checkingProfileDl, setCheckingProfileDl] = useState(true);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (userData) {
      try {
        const parsedUser = JSON.parse(userData);
        const uid = parsedUser._id || parsedUser.id;
        setUserId(uid);

        if (parsedUser.isAdmin) {
          setIsDlVerified(true);
          setCheckingProfileDl(false);
        } else if (uid) {
          axios
            .get(`/api/user/${uid}`, {
              headers: getAuthHeaders(),
              withCredentials: true,
            })
            .then((res) => {
              const verified = Boolean(res.data?.dlVerification?.verified);
              setIsDlVerified(verified);
              if (res.data) {
                localStorage.setItem('user', JSON.stringify({ ...parsedUser, ...res.data, token: parsedUser.token || '' }));
                window.dispatchEvent(new Event('userUpdated'));
              }
            })
            .catch(() => {
              setIsDlVerified(Boolean(parsedUser.dlVerification?.verified));
            })
            .finally(() => {
              setCheckingProfileDl(false);
            });
        } else {
          setCheckingProfileDl(false);
        }
      } catch (error) {
        console.error('Error parsing user data:', error);
        setLoadError('User authentication error. Please login again.');
        setCheckingProfileDl(false);
      }
    } else {
      setCheckingProfileDl(false);
      setLoadError('Please login to book a vehicle');
      setTimeout(() => {
        navigate('/sign-in');
      }, 2000);
    }

    const fetchVehicle = async () => {
      try {
        setLoading(true);
        const response = await axios.get('http://localhost:5000/getImage');
        const vehicles = response.data.data;
        const selectedVehicle = vehicles.find((v) => v._id === vehicleId);

        if (!selectedVehicle) {
          setLoadError('Vehicle not found');
          setLoading(false);
          return;
        }

        setVehicle(selectedVehicle);

        if (!selectedVehicle.isAvailable && selectedVehicle.availableFrom) {
          const availableDate = new Date(selectedVehicle.availableFrom);
          setWaitingMessage(
            `This vehicle is currently booked. It will be available after ${availableDate.toLocaleString('en-IN', {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}`
          );
        }

        setLoading(false);
      } catch (error) {
        console.error('Error fetching vehicle:', error);
        setLoadError('Error loading vehicle details');
        setLoading(false);
      }
    };

    fetchVehicle();
  }, [vehicleId, navigate]);

  useEffect(() => {
    if (startDate && startTime && endDate && endTime) {
      const start = new Date(`${startDate}T${startTime}:00`);
      const end = new Date(`${endDate}T${endTime}:00`);
      const diffMs = end - start;

      if (Number.isNaN(diffMs) || diffMs <= 0) {
        setTotalDays(0);
        setDurationLabel('');
        setTotalAmount(0);
        return;
      }

      const billedDays = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
      setTotalDays(billedDays);
      setDurationLabel(formatDuration(diffMs));

      if (vehicle && vehicle.price) {
        setTotalAmount(billedDays * vehicle.price);
      }
    } else {
      setTotalDays(0);
      setDurationLabel('');
      setTotalAmount(0);
    }
  }, [startDate, startTime, endDate, endTime, vehicle]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);

    if (!userId) {
      setFormError('Please login to book a vehicle');
      return;
    }

    if (vehicle && getVehicleOwnerInfo(vehicle).isOwnListing) {
      setFormError('You cannot book your own listed vehicle. Other users can rent this vehicle.');
      return;
    }

    if (!isDlVerified) {
      setFormError('Please verify your Driving License before booking a vehicle.');
      return;
    }

    if (!startDate || !startTime || !endDate || !endTime) {
      setFormError('Please select pickup and return dates and times.');
      return;
    }

    const start = new Date(`${startDate}T${startTime}:00`);
    const end = new Date(`${endDate}T${endTime}:00`);

    if (end <= start) {
      setFormError('Return date & time must be after pickup date & time.');
      return;
    }

    try {
      const bookingData = {
        userId,
        vehicleId,
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        totalAmount,
      };

      const response = await axios.post('/api/booking/create', bookingData, {
        headers: getAuthHeaders(),
        withCredentials: true,
      });

      if (response.status === 201) {
        navigate('/payment', {
          state: {
            bookingId: response.data._id,
            totalAmount,
            vehicleDetails: vehicle.description,
          },
        });
      }
    } catch (error) {
      console.error('Error creating booking:', error);
      if (error.response?.data?.message) {
        setFormError(error.response.data.message);
      } else {
        setFormError('Error creating booking. Please try again.');
      }
    }
  };

  const isAdmin = getStoredUser()?.isAdmin === true;

  const navLinkStyle = {
    fontWeight: 'bold',
  };

  const today = new Date().toISOString().split('T')[0];

  const ownerInfo = vehicle ? getVehicleOwnerInfo(vehicle) : { name: '', email: '', phone: '', isOwnListing: false };

  return (
    <div className="booking-form-page">
      <Navbar className='navbar' expand="lg">
        <Container>
          <Navbar.Brand href="/">
            <img
              src={logo}
              alt="Logo"
              width="100"
              height="100"
              className="d-inline-block align-top"
            />
          </Navbar.Brand>

          <Navbar.Toggle aria-controls="basic-navbar-nav" />

          <Navbar.Collapse id="basic-navbar-nav">
            <Nav className="me-auto">
              <Nav.Link href="/" style={navLinkStyle}>Home</Nav.Link>
              <Nav.Link href="/userDetails" style={navLinkStyle}>{isAdmin ? 'User Dashboard' : 'Dashboard'}</Nav.Link>
              {isAdmin && (
                <Nav.Link href="/admin" style={navLinkStyle}>Admin Dashboard</Nav.Link>
              )}
              <Nav.Link href="/my-bookings" style={navLinkStyle}>My Bookings</Nav.Link>
              <Nav.Link href="/About" style={navLinkStyle}>About Us</Nav.Link>
            </Nav>
            <ProfileMenu />
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <Container className="mt-5 mb-5">
        <h1 className="text-center mb-4">Book Your Vehicle</h1>

        {loading ? (
          <Preloader inline />
        ) : loadError ? (
          <Alert variant="danger">{loadError}</Alert>
        ) : (
          <Row className="g-4 align-items-stretch">
            <Col md={6} className="d-flex flex-column">
              <Card className="vehicle-card flex-grow-1">
                <Card.Img
                  variant="top"
                  src={resolveVehicleImageUrl(vehicle.image, '../src/pictures')}
                  alt={vehicle.description}
                  className="vehicle-image"
                />
                <Card.Body>
                  <Card.Title>{vehicle.description}</Card.Title>
                  <Card.Text>
                    <strong>Price:</strong> ₹{vehicle.price} per day<br />
                    <strong>RC Number:</strong> {vehicle.detail}<br />
                    <strong>Type:</strong> {vehicle.vehicleType || 'Not specified'}
                  </Card.Text>
                </Card.Body>
              </Card>
            </Col>

            <Col md={6} className="d-flex flex-column">
              {ownerInfo.isOwnListing && (
                <Alert variant="warning">
                  You cannot rent a vehicle you listed yourself. Other users can book this vehicle.
                </Alert>
              )}

              {waitingMessage && (
                <Alert variant="warning">
                  <h4>Vehicle Currently Booked</h4>
                  <p>{waitingMessage}</p>
                  <p>You can still make a booking for a future date and time after the vehicle becomes available.</p>
                </Alert>
              )}

              <Card className="booking-form-card flex-grow-1">
                <Card.Header>
                  <h3>Booking Details</h3>
                </Card.Header>
                <Card.Body className="d-flex flex-column">
                  {formError && <Alert variant="danger">{formError}</Alert>}

                  {!checkingProfileDl && !isDlVerified && (
                    <Alert variant="warning" className="py-2 mb-3">
                      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
                        <span className="small">
                          <strong>Driving License Required:</strong> Verify your Driving License first to book any vehicle.
                        </span>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() =>
                            navigate(`/ai-inspection?returnTo=${encodeURIComponent(`/booking/${vehicleId}`)}`)
                          }
                        >
                          Verify Driving License
                        </Button>
                      </div>
                    </Alert>
                  )}

                  <Form onSubmit={handleSubmit} className="d-flex flex-column flex-grow-1">
                    <Row className="g-3 mb-3">
                      <Col sm={7}>
                        <Form.Group>
                          <Form.Label>Pickup Date</Form.Label>
                          <Form.Control
                            type="date"
                            value={startDate}
                            onChange={(e) => {
                              setStartDate(e.target.value);
                              if (!endDate) setEndDate(e.target.value);
                            }}
                            min={today}
                            required
                          />
                        </Form.Group>
                      </Col>
                      <Col sm={5}>
                        <Form.Group>
                          <Form.Label>Pickup Time</Form.Label>
                          <Form.Control
                            type="time"
                            value={startTime}
                            onChange={(e) => setStartTime(e.target.value)}
                            required
                          />
                        </Form.Group>
                      </Col>
                    </Row>

                    <Row className="g-3 mb-3">
                      <Col sm={7}>
                        <Form.Group>
                          <Form.Label>Return Date</Form.Label>
                          <Form.Control
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            min={startDate || today}
                            required
                          />
                        </Form.Group>
                      </Col>
                      <Col sm={5}>
                        <Form.Group>
                          <Form.Label>Return Time</Form.Label>
                          <Form.Control
                            type="time"
                            value={endTime}
                            onChange={(e) => setEndTime(e.target.value)}
                            required
                          />
                        </Form.Group>
                      </Col>
                    </Row>

                    {totalDays > 0 && (
                      <div className="booking-summary">
                        <h4>Booking Summary</h4>
                        <p><strong>From:</strong> {formatTimestamp(startDate, startTime)}</p>
                        <p><strong>To:</strong> {formatTimestamp(endDate, endTime)}</p>
                        <p><strong>Duration:</strong> {durationLabel} ({totalDays} {totalDays === 1 ? 'day' : 'days'} billing)</p>
                        <p><strong>Price per Day:</strong> ₹{vehicle.price}</p>
                        <p className="total-amount"><strong>Total Amount:</strong> ₹{totalAmount}</p>
                      </div>
                    )}

                    {startDate && endDate && (!startTime || !endTime) && (
                      <p className="text-muted small mb-2">
                        Please enter both pickup time and return time manually to see the total and book.
                      </p>
                    )}

                    <Button
                      variant="primary"
                      type="submit"
                      className="w-100 mt-auto pt-2 pb-2"
                      disabled={
                        ownerInfo.isOwnListing ||
                        checkingProfileDl ||
                        !isDlVerified ||
                        !startDate ||
                        !endDate ||
                        !startTime ||
                        !endTime ||
                        totalDays <= 0
                      }
                    >
                      {ownerInfo.isOwnListing ? 'Unavailable for Owner' : 'Proceed to Payment'}
                    </Button>
                  </Form>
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

export default BookingForm;
