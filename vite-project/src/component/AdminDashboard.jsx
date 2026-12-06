import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { Container, Row, Col, Card, Table, Button, Badge, Tabs, Tab, Form, Alert } from 'react-bootstrap';
import { Navbar, Nav } from 'react-bootstrap';
import { useNavigate, useSearchParams } from 'react-router-dom';
import logo from './logo.png';
import './AdminDashboard.css';
import Footer from './Footer';
import { Preloader } from './Preloader';
import ProfileMenu from './ProfileMenu';
import AdminAiAnalytics from './AdminAiAnalytics';
import AdminDamageInspection from './AdminDamageInspection';
import AdminDeleteModal from './AdminDeleteModal';
import CustomAlertDialog from './CustomAlertDialog';
import { getAuthHeaders } from '../utils/authHeaders';
import { resolveVehicleImageUrl } from '../utils/firebaseStorage';

const AI_BASE_URL = (import.meta.env.VITE_AI_API_URL || 'http://localhost:8000/chat').replace(/\/chat\/?$/, '');
const VALID_TABS = new Set(['users', 'bookings', 'vehicles', 'inspections', 'ai-analytics']);

function AdminDashboard() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTabParam = searchParams.get('tab');
  const [users, setUsers] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(VALID_TABS.has(initialTabParam) ? initialTabParam : 'users');
  const [inspectionBookingId, setInspectionBookingId] = useState(searchParams.get('bookingId') || '');
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentUser, setCurrentUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [aiAnalytics, setAiAnalytics] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [actionNotice, setActionNotice] = useState(null);
  const [showAdminOnlyAlert, setShowAdminOnlyAlert] = useState(false);

  const refreshAdminLists = useCallback(async () => {
    const requestConfig = {
      headers: getAuthHeaders(),
      withCredentials: true,
    };
    const [usersResponse, bookingsResponse, vehiclesResponse] = await Promise.all([
      axios.get('/api/user/all', requestConfig),
      axios.get('/api/booking/all', requestConfig),
      axios.get('http://localhost:5000/getImage'),
    ]);
    setUsers(usersResponse.data);
    setBookings(bookingsResponse.data);
    setVehicles(vehiclesResponse.data.data);
  }, []);

  const fetchAiAnalytics = useCallback(async () => {
    try {
      setAiLoading(true);
      setAiError('');
      const res = await axios.get(`${AI_BASE_URL}/admin/ai-analytics`, {
        headers: getAuthHeaders(),
      });
      setAiAnalytics(res.data);
    } catch (err) {
      setAiError(
        err?.response?.data?.detail ||
          'Start the Python AI service at http://localhost:8000 to view live AI telemetry & Prompt Guard logs.'
      );
    } finally {
      setAiLoading(false);
    }
  }, []);

  useEffect(() => {
    // Check if user is logged in and get user data
    const userData = localStorage.getItem('user');
    let parsedUser = null;
    if (userData) {
      try {
        parsedUser = JSON.parse(userData);
        setCurrentUser(parsedUser);
        setIsAdmin(parsedUser.isAdmin === true);
      } catch (error) {
        console.error('Error parsing user data:', error);
      }
    }

    if (!parsedUser || parsedUser.isAdmin !== true) {
      navigate(parsedUser ? '/userDetails' : '/sign-in');
      return;
    }

    // Fetch users, bookings, and vehicles data (admin only)
    const fetchData = async () => {
      try {
        setLoading(true);
        await refreshAdminLists();
        setLoading(false);
      } catch (error) {
        console.error('Error fetching data:', error);
        setLoading(false);
      }
    };

    fetchData();
    fetchAiAnalytics();
  }, [navigate, fetchAiAnalytics, refreshAdminLists]);

  const handleConfirmDelete = async ({ reason, sendEmail, recipientEmail }) => {
    if (!deleteTarget || !isAdmin) return;

    const endpoints = {
      user: `/api/user/${deleteTarget.id}`,
      booking: `/api/booking/${deleteTarget.id}`,
      vehicle: `/api/vehicle/${deleteTarget.id}`,
    };
    const endpoint = endpoints[deleteTarget.type];
    if (!endpoint) return;

    try {
      setDeleting(true);
      await axios.delete(endpoint, {
        headers: getAuthHeaders(),
        withCredentials: true,
        data: { reason, recipientEmail },
      });

      if (deleteTarget.type === 'booking' && selectedBooking?._id === deleteTarget.id) {
        setSelectedBooking(null);
      }

      await refreshAdminLists();

      const mailSubject = `Vehicle Rental System Notice: ${deleteTarget.title} Removed`;
      const mailBody =
        `Hello ${deleteTarget.recipientName || 'User'},\n\n` +
        `Your ${deleteTarget.type} (${deleteTarget.title}${deleteTarget.meta ? ` - ${deleteTarget.meta}` : ''}) has been removed by the Vehicle Rental System administrator.\n\n` +
        `Reason / Complaint Details:\n${reason}\n\n` +
        `If you believe this was in error, please contact utkarshsingh866@gmail.com.\n\n` +
        `Regards,\nVehicle Rental System Admin`;
      const mailtoUrl = recipientEmail
        ? `mailto:${encodeURIComponent(recipientEmail)}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(mailBody)}`
        : '';

      if (sendEmail && recipientEmail) {
        try {
          const { default: emailjs } = await import('@emailjs/browser');
          await emailjs.send(
            'service_t1qg5kb',
            'template_i394apx',
            {
              user_name: deleteTarget.recipientName || 'User',
              to_name: deleteTarget.recipientName || 'User',
              user_email: recipientEmail,
              to_email: recipientEmail,
              reply_to: 'utkarshsingh866@gmail.com',
              message: mailBody,
            },
            { publicKey: 'ZykJYTEr-15OxCQOd' }
          );
          setActionNotice({
            variant: 'success',
            text: `${deleteTarget.title} deleted and complaint notice sent to ${recipientEmail}.`,
            mailtoUrl,
          });
        } catch {
          setActionNotice({
            variant: 'warning',
            text: `${deleteTarget.title} deleted from database, but automated email delivery could not reach ${recipientEmail}. Click "Open Email App" to send directly.`,
            mailtoUrl,
          });
        }
      } else {
        setActionNotice({
          variant: 'success',
          text: `${deleteTarget.title} deleted successfully.`,
          mailtoUrl: '',
        });
      }

      setDeleteTarget(null);
    } catch (error) {
      setActionNotice({
        variant: 'danger',
        text: error?.response?.data?.message || `Failed to delete ${deleteTarget.type}.`,
        mailtoUrl: '',
      });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleUpdateBookingStatus = async (bookingId, newStatus) => {
    // Only allow admins to update booking status
    if (!isAdmin) {
      // Native browser alert preserved for future reference:
      // alert('Only administrators can update booking status');
      setShowAdminOnlyAlert(true);
      return;
    }

    try {
      const requestConfig = {
        headers: getAuthHeaders(),
        withCredentials: true,
      };
      await axios.put(
        `/api/booking/${bookingId}/status`,
        { status: newStatus },
        requestConfig
      );

      // Refresh bookings after update
      const bookingsResponse = await axios.get('/api/booking/all', requestConfig);
      setBookings(bookingsResponse.data);

      // If the status is 'completed', refresh vehicles as well
      if (newStatus === 'completed') {
        const vehiclesResponse = await axios.get('http://localhost:5000/getImage');
        setVehicles(vehiclesResponse.data.data);
      }

      setSelectedBooking(null);
    } catch (error) {
      console.error('Error updating booking status:', error);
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

  const filteredBookings = statusFilter === 'all'
    ? bookings
    : bookings.filter(booking => booking.status === statusFilter);

  const navLinkStyle = {
    fontWeight: 'bold',
  };

  return (
    <div className="admin-dashboard">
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
              <Nav.Link href="/userDetails" style={navLinkStyle}>User Dashboard</Nav.Link>
              <Nav.Link href="/admin" style={navLinkStyle}>Admin Dashboard</Nav.Link>
              <Nav.Link href="/About" style={navLinkStyle}>About Us</Nav.Link>
            </Nav>
            <ProfileMenu />
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <Container className="mt-4">
        <h1 className="text-center mb-4">Admin Dashboard</h1>

        {actionNotice && (
          <Alert
            variant={actionNotice.variant}
            dismissible
            onClose={() => setActionNotice(null)}
            className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4"
          >
            <span>{actionNotice.text}</span>
            {actionNotice.mailtoUrl && (
              <a href={actionNotice.mailtoUrl} className="btn btn-sm btn-outline-dark">
                Open Email App
              </a>
            )}
          </Alert>
        )}

        {!isAdmin && (
          <Alert variant="info" className="mb-4">
            <Alert.Heading>View-Only Mode</Alert.Heading>
            <p>
              You are viewing the dashboard in read-only mode. Only administrators can make changes to bookings and vehicle status.
              If you need to make changes, please contact an administrator.
            </p>
          </Alert>
        )}

        {loading ? (
          <Preloader inline />
        ) : (
          <Tabs
            activeKey={activeTab}
            onSelect={(k) => {
              setActiveTab(k);
              setSearchParams((prev) => {
                const next = new URLSearchParams(prev);
                next.set('tab', k);
                return next;
              });
              if (k === 'ai-analytics') {
                fetchAiAnalytics();
              }
            }}
            className="mb-4"
          >
            <Tab eventKey="users" title="Users">
              <Card>
                <Card.Header>
                  <h3>User Management</h3>
                </Card.Header>
                <Card.Body>
                  <Table striped bordered hover responsive>
                    <thead>
                      <tr>
                        <th>Username</th>
                        <th>Email</th>
                        <th>Joined Date</th>
                        <th>DL KYC</th>
                        <th>Admin Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((user) => {
                        const isSelf =
                          String(user._id) === String(currentUser?._id || currentUser?.id || '');
                        return (
                          <tr key={user._id}>
                            <td>{user.username}</td>
                            <td>{user.email}</td>
                            <td>{new Date(user.createdAt).toLocaleDateString()}</td>
                            <td>
                              {user.isAdmin ? (
                                <Badge bg="light" text="dark" title="Administrators do not require a driving license">
                                  N/A (Admin)
                                </Badge>
                              ) : user.dlVerification?.verified ? (
                                <Badge bg="success" title={user.dlVerification.licenseNumber || ''}>
                                  DL Verified
                                </Badge>
                              ) : (
                                <Badge bg="light" text="dark">Unverified</Badge>
                              )}
                            </td>
                            <td>
                              <Badge bg={user.isAdmin ? 'success' : 'secondary'}>
                                {user.isAdmin ? 'Admin' : 'User'}
                              </Badge>
                            </td>
                            <td>
                              <Button
                                variant="outline-danger"
                                size="sm"
                                disabled={!isAdmin || isSelf}
                                title={
                                  isSelf
                                    ? 'Cannot delete your own active admin account'
                                    : 'Delete user & send complaint notice'
                                }
                                onClick={() =>
                                  setDeleteTarget({
                                    type: 'user',
                                    id: user._id,
                                    title: user.username,
                                    email: user.email,
                                    recipientName: user.username,
                                    meta: user.isAdmin ? 'Admin Account' : 'User Account',
                                  })
                                }
                              >
                                Delete
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </Card.Body>
              </Card>
            </Tab>

            <Tab eventKey="bookings" title="Bookings">
              <Card>
                <Card.Header className="d-flex justify-content-between align-items-center">
                  <h3>Booking Management</h3>
                  <Form.Select
                    style={{ width: '200px' }}
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="all">All Bookings</option>
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="ongoing">Ongoing</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </Form.Select>
                </Card.Header>
                <Card.Body>
                  <Table striped bordered hover responsive>
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Vehicle</th>
                        <th>Start Date</th>
                        <th>End Date</th>
                        <th>Status</th>
                        <th>Vision AI</th>
                        <th>Amount</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBookings.map((booking) => (
                        <tr key={booking._id}>
                          <td>{booking.userId?.username || 'Unknown'}</td>
                          <td>{booking.vehicleId?.description || 'Unknown'}</td>
                          <td>{new Date(booking.startDate).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                          <td>{new Date(booking.endDate).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                          <td>
                            <Badge bg={getStatusBadgeVariant(booking.status)}>
                              {booking.status}
                            </Badge>
                          </td>
                          <td className="small">
                            <div className="d-flex flex-wrap gap-1">
                              {booking.dlVerification?.verified && (
                                <Badge bg="success">DL ✓</Badge>
                              )}
                              {booking.damageInspection?.preTrip && (
                                <Badge bg={booking.damageInspection.preTrip.verdict === 'flagged_for_review' ? 'danger' : 'info'}>
                                  Pre {booking.damageInspection.preTrip.conditionScore}/100
                                </Badge>
                              )}
                              {booking.damageInspection?.postTrip && (
                                <Badge bg={booking.damageInspection.postTrip.verdict === 'flagged_for_review' ? 'danger' : 'primary'}>
                                  Post {booking.damageInspection.postTrip.conditionScore}/100
                                </Badge>
                              )}
                              {!booking.dlVerification?.verified &&
                                !booking.damageInspection?.preTrip &&
                                !booking.damageInspection?.postTrip && <span className="text-muted">—</span>}
                            </div>
                          </td>
                          <td>₹{booking.totalAmount}</td>
                          <td>
                            <div className="d-flex flex-wrap gap-2">
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => setSelectedBooking(booking)}
                                disabled={!isAdmin}
                                title={!isAdmin ? "Only administrators can manage bookings" : ""}
                              >
                                {isAdmin ? "Manage" : "View Details"}
                              </Button>
                              <Button
                                variant="outline-primary"
                                size="sm"
                                disabled={!isAdmin}
                                title="Analyze pickup / return vehicle damage with Vision AI"
                                onClick={() => {
                                  setInspectionBookingId(booking._id);
                                  setActiveTab('inspections');
                                  setSearchParams({ tab: 'inspections', bookingId: booking._id });
                                }}
                              >
                                AI Inspect
                              </Button>
                              <Button
                                variant="outline-danger"
                                size="sm"
                                disabled={!isAdmin}
                                title="Delete booking & send complaint notice"
                                onClick={() =>
                                  setDeleteTarget({
                                    type: 'booking',
                                    id: booking._id,
                                    title: booking.vehicleId?.description || 'Booking',
                                    email: booking.userId?.email || '',
                                    recipientName: booking.userId?.username || 'Customer',
                                    meta: `#${String(booking._id).slice(-6)} • ₹${booking.totalAmount}`,
                                  })
                                }
                              >
                                Delete
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </Card.Body>
              </Card>

              {selectedBooking && (
                <Card className="mt-3">
                  <Card.Header>
                    <h4>Update Booking Status</h4>
                  </Card.Header>
                  <Card.Body>
                    <Row>
                      <Col md={6}>
                        <p><strong>User:</strong> {selectedBooking.userId?.username || 'Unknown'}</p>
                        <p><strong>Vehicle:</strong> {selectedBooking.vehicleId?.description || 'Unknown'}</p>
                        <p><strong>Current Status:</strong>
                          <Badge bg={getStatusBadgeVariant(selectedBooking.status)} className="ms-2">
                            {selectedBooking.status}
                          </Badge>
                        </p>
                      </Col>
                      <Col md={6}>
                        <p><strong>Start Date:</strong> {new Date(selectedBooking.startDate).toLocaleDateString()}</p>
                        <p><strong>End Date:</strong> {new Date(selectedBooking.endDate).toLocaleDateString()}</p>
                        <p><strong>Amount:</strong> ₹{selectedBooking.totalAmount}</p>
                        {selectedBooking.dlVerification?.verified && (
                          <p><strong>AI DL KYC:</strong> Verified ({selectedBooking.dlVerification.licenseNumber || 'On File'})</p>
                        )}
                        {selectedBooking.damageInspection?.postTrip && (
                          <p>
                            <strong>Return AI Check:</strong> {selectedBooking.damageInspection.postTrip.conditionScore}/100 ({selectedBooking.damageInspection.postTrip.verdict})
                          </p>
                        )}
                      </Col>
                    </Row>
                    <div className="mt-3">
                      <h5>Change Status:</h5>
                      <div className="d-flex gap-2 mt-2">
                        <Button
                          variant="outline-warning"
                          onClick={() => handleUpdateBookingStatus(selectedBooking._id, 'pending')}
                          disabled={selectedBooking.status === 'pending' || !isAdmin}
                        >
                          Pending
                        </Button>
                        <Button
                          variant="outline-info"
                          onClick={() => handleUpdateBookingStatus(selectedBooking._id, 'confirmed')}
                          disabled={selectedBooking.status === 'confirmed' || !isAdmin}
                        >
                          Confirm
                        </Button>
                        <Button
                          variant="outline-primary"
                          onClick={() => handleUpdateBookingStatus(selectedBooking._id, 'ongoing')}
                          disabled={selectedBooking.status === 'ongoing' || !isAdmin}
                        >
                          Mark as Ongoing
                        </Button>
                        <Button
                          variant="outline-success"
                          onClick={() => handleUpdateBookingStatus(selectedBooking._id, 'completed')}
                          disabled={selectedBooking.status === 'completed' || !isAdmin}
                        >
                          Complete
                        </Button>
                        <Button
                          variant="outline-danger"
                          onClick={() => handleUpdateBookingStatus(selectedBooking._id, 'cancelled')}
                          disabled={selectedBooking.status === 'cancelled' || !isAdmin}
                        >
                          Cancel
                        </Button>
                        {!isAdmin && (
                          <div className="mt-2 text-muted">
                            <small>Only administrators can change booking status</small>
                          </div>
                        )}
                      </div>
                    </div>
                  </Card.Body>
                  <Card.Footer>
                    <Button variant="secondary" onClick={() => setSelectedBooking(null)}>Close</Button>
                  </Card.Footer>
                </Card>
              )}
            </Tab>

            <Tab eventKey="vehicles" title="Vehicles">
              <Card>
                <Card.Header>
                  <h3>Vehicle Management</h3>
                </Card.Header>
                <Card.Body>
                  <Table striped bordered hover responsive>
                    <thead>
                      <tr>
                        <th>Image</th>
                        <th>Description</th>
                        <th>Price</th>
                        <th>RC Number</th>
                        <th>Owner</th>
                        <th>Status</th>
                        <th>Available From</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vehicles.map((vehicle) => (
                        <tr key={vehicle._id}>
                          <td>
                            <img
                              src={resolveVehicleImageUrl(vehicle.image, './src/pictures')}
                              alt={vehicle.description}
                              style={{ width: '100px', height: '60px', objectFit: 'cover' }}
                            />
                          </td>
                          <td>{vehicle.description}</td>
                          <td>₹{vehicle.price}</td>
                          <td>{vehicle.detail}</td>
                          <td className="small">
                            <div>{vehicle.ownerName || vehicle.ownerId?.username || '—'}</div>
                            {vehicle.ownerPhone && <div>{vehicle.ownerPhone}</div>}
                            {(vehicle.ownerEmail || vehicle.ownerId?.email) && (
                              <div className="text-muted">{vehicle.ownerEmail || vehicle.ownerId?.email}</div>
                            )}
                          </td>
                          <td>
                            <Badge bg={vehicle.isAvailable ? 'success' : 'danger'}>
                              {vehicle.isAvailable ? 'Available' : 'Booked'}
                            </Badge>
                          </td>
                          <td>
                            {vehicle.availableFrom
                              ? new Date(vehicle.availableFrom).toLocaleDateString()
                              : 'Now'}
                          </td>
                          <td>
                            <Button
                              variant="outline-danger"
                              size="sm"
                              disabled={!isAdmin}
                              title="Delete vehicle & notify owner"
                              onClick={() =>
                                setDeleteTarget({
                                  type: 'vehicle',
                                  id: vehicle._id,
                                  title: vehicle.description || 'Vehicle',
                                  email: vehicle.ownerEmail || vehicle.ownerId?.email || '',
                                  recipientName: vehicle.ownerName || vehicle.ownerId?.username || 'Vehicle Owner',
                                  meta: `RC: ${vehicle.detail || 'N/A'}`,
                                })
                              }
                            >
                              Delete
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </Card.Body>
              </Card>
            </Tab>

            <Tab eventKey="inspections" title="Damage Inspection">
              <AdminDamageInspection
                bookings={bookings}
                vehicles={vehicles}
                initialBookingId={inspectionBookingId}
                onInspectionSaved={refreshAdminLists}
              />
            </Tab>

            <Tab eventKey="ai-analytics" title="AI Analytics">
              <AdminAiAnalytics
                analytics={aiAnalytics}
                loading={aiLoading}
                error={aiError}
                onRefresh={fetchAiAnalytics}
              />
            </Tab>
          </Tabs>
        )}
      </Container>
      <AdminDeleteModal
        target={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        deleting={deleting}
      />
      <CustomAlertDialog
        show={showAdminOnlyAlert}
        title="Admin Access Required"
        message="Only administrators can update booking status"
        variant="warning"
        confirmText="OK"
        onConfirm={() => setShowAdminOnlyAlert(false)}
        onClose={() => setShowAdminOnlyAlert(false)}
      />
      <Footer />
    </div>
  );
}

export default AdminDashboard;
