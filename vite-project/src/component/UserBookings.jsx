import { useState, useEffect } from 'react';
import axios from 'axios';
import { Container, Row, Col, Card, Table, Button, Badge, Alert, Modal, Form } from 'react-bootstrap';
import { Navbar, Nav } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import logo from './logo.png';
import './UserBookings.css';
import Footer from './Footer';
import { Preloader } from './Preloader';
import ProfileMenu from './ProfileMenu';
import { getAuthHeaders, getStoredUser, getVehicleOwnerInfo } from '../utils/authHeaders';
import { resolveVehicleImageUrl } from '../utils/firebaseStorage';
import CustomAlertDialog from './CustomAlertDialog';

function UserBookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [userId, setUserId] = useState('');
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [clearingHistory, setClearingHistory] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const navigate = useNavigate();
  const isAdmin = getStoredUser()?.isAdmin === true;

  useEffect(() => {
    // Get the current user ID from localStorage
    const userData = localStorage.getItem('user');
    if (userData) {
      try {
        const parsedUser = JSON.parse(userData);
        const id = parsedUser._id || parsedUser.id;
        setUserId(id);
        fetchUserBookings(id);
      } catch (error) {
        console.error('Error parsing user data:', error);
        setError('User authentication error. Please login again.');
        setTimeout(() => {
          navigate('/sign-in');
        }, 2000);
      }
    } else {
      setError('Please login to view your bookings');
      setTimeout(() => {
        navigate('/sign-in');
      }, 2000);
    }
  }, [navigate]);

  const fetchUserBookings = async (id) => {
    try {
      setLoading(true);
      setError(null);
      const response = await axios.get(`/api/booking/user/${id}`, {
        headers: getAuthHeaders(),
        withCredentials: true,
      });
      setBookings(Array.isArray(response.data) ? response.data : []);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching bookings:', error);
      if (error.response?.status === 401) {
        localStorage.removeItem('user');
        setError('Session expired. Redirecting to Sign In...');
        setLoading(false);
        setTimeout(() => navigate('/sign-in'), 1500);
        return;
      }
      setError(error.response?.data?.message || 'Error loading your bookings. Please try again.');
      setLoading(false);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    try {
      await axios.put(
        `/api/booking/${bookingId}/cancel`,
        {},
        { headers: getAuthHeaders(), withCredentials: true }
      );
      // Refresh bookings after cancellation
      fetchUserBookings(userId);
    } catch (error) {
      console.error('Error cancelling booking:', error);
      setError(error.response?.data?.message || 'Error cancelling booking. Please try again.');
    }
  };

  const handleClearHistory = () => {
    const clearable = bookings.some((b) => b.status === 'completed' || b.status === 'cancelled');
    if (!clearable) {
      setStatusMessage({
        variant: 'info',
        text: 'Only completed or cancelled bookings can be cleared. Cancel or complete active bookings first.',
      });
      return;
    }

    // Native browser confirm preserved for future reference:
    // if (!window.confirm('Clear all completed and cancelled bookings from your history?')) {
    //   return;
    // }

    setShowClearConfirm(true);
  };

  const handleConfirmClearHistory = async () => {
    try {
      setClearingHistory(true);
      setStatusMessage(null);
      const res = await axios.delete(`/api/booking/user/${userId}/history`, {
        headers: getAuthHeaders(),
        withCredentials: true,
      });
      await fetchUserBookings(userId);
      setStatusMessage({
        variant: 'success',
        text: res.data?.message || 'Booking history cleared.',
      });
    } catch (error) {
      console.error('Error clearing booking history:', error);
      setError(error.response?.data?.message || 'Error clearing booking history. Please try again.');
    } finally {
      setClearingHistory(false);
      setShowClearConfirm(false);
    }
  };

  const handleOpenFeedbackModal = (booking) => {
    setSelectedBooking(booking);
    setShowFeedbackModal(true);
  };

  const handleCloseFeedbackModal = () => {
    setShowFeedbackModal(false);
    setSelectedBooking(null);
    setRating(5);
    setComment('');
  };

  const handleSubmitFeedback = async () => {
    try {
      await axios.put(
        `/api/booking/${selectedBooking._id}/feedback`,
        {
          rating,
          comment
        },
        { headers: getAuthHeaders(), withCredentials: true }
      );
      // Refresh bookings after submitting feedback
      fetchUserBookings(userId);
      handleCloseFeedbackModal();
    } catch (error) {
      console.error('Error submitting feedback:', error);
      setError('Error submitting feedback. Please try again.');
    }
  };

  const getStatusBadgeVariant = (status) => {
    switch (status) {
      case 'pending': return 'warning';
      case 'confirmed': return 'info';
      case 'ongoing': return 'primary';
      case 'completed': return 'success';
      case 'cancelled': return 'danger';
      default: return 'secondary';
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const navLinkStyle = {
    fontWeight: 'bold',
  };

  return (
    <div className="user-bookings-page">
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
              <Nav.Link href="/vehicles" style={navLinkStyle}>Vehicles</Nav.Link>
              <Nav.Link href="/About" style={navLinkStyle}>About Us</Nav.Link>
            </Nav>
            <ProfileMenu />
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <Container className="mt-4 mb-5">
        <h1 className="text-center mb-4">My Bookings</h1>

        {statusMessage && (
          <Alert variant={statusMessage.variant} dismissible onClose={() => setStatusMessage(null)}>
            {statusMessage.text}
          </Alert>
        )}

        {loading ? (
          <Preloader inline />
        ) : error ? (
          <Alert variant="danger">{error}</Alert>
        ) : bookings.length === 0 ? (
          <div className="empty-bookings-card">
            <p className="empty-bookings-text">You don&apos;t have any bookings yet.</p>
            <Button className="browse-vehicles-btn" onClick={() => navigate('/vehicles')}>
              Browse Vehicles
            </Button>
          </div>
        ) : (
          <Row>
            <Col>
              <Card>
                <Card.Header className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <h3>Your Booking History</h3>
                  <Button
                    variant="outline-danger"
                    size="sm"
                    className="clear-history-btn"
                    onClick={handleClearHistory}
                    disabled={clearingHistory}
                  >
                    {clearingHistory ? 'Clearing...' : 'Clear Booking History'}
                  </Button>
                </Card.Header>
                <Card.Body>
                  <Table striped bordered hover responsive>
                    <thead>
                      <tr>
                        <th>Vehicle</th>
                        <th>Owner Contact</th>
                        <th>Booking Period</th>
                        <th>Status</th>
                        <th>Amount</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bookings.map((booking) => {
                        const owner = booking.vehicleId
                          ? getVehicleOwnerInfo(booking.vehicleId, getStoredUser())
                          : { name: '', email: '', phone: '' };

                        return (
                        <tr key={booking._id}>
                          <td>
                            <div className="d-flex align-items-center">
                              {booking.vehicleId?.image && (
                                <img 
                                  src={resolveVehicleImageUrl(booking.vehicleId.image, '../src/pictures')} 
                                  alt={booking.vehicleId?.description || 'Vehicle'} 
                                  style={{ width: '60px', height: '40px', objectFit: 'cover', marginRight: '10px' }}
                                />
                              )}
                              <div>
                                <strong>{booking.vehicleId?.description || 'Unknown Vehicle'}</strong><br />
                                <small>RC: {booking.vehicleId?.detail}</small>
                              </div>
                            </div>
                          </td>
                          <td>
                            {owner.name || owner.phone || owner.email ? (
                              <div className="small">
                                {owner.name && <div><strong>{owner.name}</strong></div>}
                                {owner.phone && (
                                  <div>
                                    <a href={`tel:${owner.phone}`}>{owner.phone}</a>
                                  </div>
                                )}
                                {owner.email && (
                                  <div>
                                    <a href={`mailto:${owner.email}`}>{owner.email}</a>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-muted small">&mdash;</span>
                            )}
                          </td>
                          <td>
                            <div>
                              <strong>From:</strong> {formatDate(booking.startDate)}<br />
                              <strong>To:</strong> {formatDate(booking.endDate)}
                            </div>
                          </td>
                          <td>
                            <Badge bg={getStatusBadgeVariant(booking.status)}>
                              {booking.status}
                            </Badge>
                            {booking.dlVerification?.verified && (
                              <Badge bg="success" className="ms-1">DL ✓</Badge>
                            )}
                            {booking.damageInspection?.preTrip && (
                              <div className="small text-muted mt-1">
                                Pre-Ride: {booking.damageInspection.preTrip.conditionScore}/100 ({booking.damageInspection.preTrip.verdict})
                              </div>
                            )}
                            {booking.damageInspection?.postTrip && (
                              <div className="small text-muted">
                                Return: {booking.damageInspection.postTrip.conditionScore}/100 ({booking.damageInspection.postTrip.verdict})
                              </div>
                            )}
                          </td>
                          <td>₹{booking.totalAmount}</td>
                          <td>
                            {booking.status === 'pending' || booking.status === 'confirmed' ? (
                              <Button 
                                variant="outline-danger" 
                                size="sm"
                                onClick={() => handleCancelBooking(booking._id)}
                                className="me-2"
                              >
                                Cancel
                              </Button>
                            ) : null}
                            
                            {booking.status === 'completed' && !booking.feedback ? (
                              <Button 
                                variant="outline-primary" 
                                size="sm"
                                onClick={() => handleOpenFeedbackModal(booking)}
                              >
                                Add Feedback
                              </Button>
                            ) : null}
                            
                            {booking.feedback ? (
                              <Badge bg="success">Feedback Submitted</Badge>
                            ) : null}
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </Card.Body>
              </Card>
            </Col>
          </Row>
        )}
      </Container>

      {/* Feedback Modal */}
      <Modal show={showFeedbackModal} onHide={handleCloseFeedbackModal}>
        <Modal.Header closeButton>
          <Modal.Title>Rate Your Experience</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {selectedBooking && (
            <Form>
              <Form.Group className="mb-3">
                <Form.Label>Vehicle: {selectedBooking.vehicleId?.description}</Form.Label>
              </Form.Group>
              
              <Form.Group className="mb-3">
                <Form.Label>Rating (1-5)</Form.Label>
                <Form.Select 
                  value={rating} 
                  onChange={(e) => setRating(Number(e.target.value))}
                >
                  <option value="5">5 - Excellent</option>
                  <option value="4">4 - Very Good</option>
                  <option value="3">3 - Good</option>
                  <option value="2">2 - Fair</option>
                  <option value="1">1 - Poor</option>
                </Form.Select>
              </Form.Group>
              
              <Form.Group className="mb-3">
                <Form.Label>Comments</Form.Label>
                <Form.Control 
                  as="textarea" 
                  rows={3} 
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share your experience with this vehicle..."
                />
              </Form.Group>
            </Form>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={handleCloseFeedbackModal}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSubmitFeedback}>
            Submit Feedback
          </Button>
        </Modal.Footer>
      </Modal>

      <CustomAlertDialog
        show={showClearConfirm}
        title="Clear Booking History"
        message="Clear all completed and cancelled bookings from your history?"
        variant="warning"
        confirmText="Clear History"
        cancelText="Cancel"
        loading={clearingHistory}
        onConfirm={handleConfirmClearHistory}
        onClose={() => setShowClearConfirm(false)}
      />

      <Footer />
    </div>
  );
}

export default UserBookings;
