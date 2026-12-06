import { useState, useEffect } from 'react';
import { Container as BsContainer, Nav, Navbar } from 'react-bootstrap';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Box, Button, Alert, Typography } from '@mui/material';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import axios from 'axios';
import logo from './logo.png';
import Footer from './Footer';
import ProfileMenu from './ProfileMenu';
import RazorpayForm from './RazorpayForm';
import { getAuthHeaders, getStoredUser } from '../utils/authHeaders';
import './Payment.css';

const theme = createTheme({
  palette: {
    primary: {
      main: '#ff4d00',
      dark: '#e03e00',
      contrastText: '#ffffff',
    },
    secondary: {
      main: '#e03e00',
    },
  },
  components: {
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: '#ff4d00',
          },
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          '&.Mui-focused': {
            color: '#ff4d00',
          },
        },
      },
    },
  },
});

const loadRazorpayScript = () =>
  new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector('script[src*="checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

const Paymentg = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [paymentComplete, setPaymentComplete] = useState(false);
  const [paymentId, setPaymentId] = useState('');
  const [bookingDetails, setBookingDetails] = useState(null);
  const [error, setError] = useState(null);
  const [upiLoading, setUpiLoading] = useState(false);
  const [upiError, setUpiError] = useState('');
  const isAdmin = getStoredUser()?.isAdmin === true;

  useEffect(() => {
    if (location.state && location.state.bookingId) {
      setBookingDetails(location.state);
    } else {
      setError('No booking information found. Please try booking again.');
    }
  }, [location]);

  const launchRazorpayCheckout = async () => {
    if (!bookingDetails?.bookingId || upiLoading) return;
    setUpiLoading(true);
    setUpiError('');

    try {
      const scriptReady = await loadRazorpayScript();
      if (!scriptReady || !window.Razorpay) {
        setUpiError('Could not load Razorpay checkout script. Check your internet connection and try again.');
        setUpiLoading(false);
        return;
      }

      const orderRes = await axios.post(
        `/api/booking/${bookingDetails.bookingId}/create-order`,
        {},
        { headers: getAuthHeaders(), withCredentials: true }
      );
      const { orderId, amount, currency, keyId, prefill } = orderRes.data;

      const options = {
        key: keyId,
        amount,
        currency: currency || 'INR',
        name: 'Vehicle Rental System',
        description: bookingDetails.vehicleDetails
          ? `Booking: ${bookingDetails.vehicleDetails}`
          : 'Vehicle Rental Payment',
        order_id: orderId,
        prefill: {
          name: prefill?.name || '',
          email: prefill?.email || '',
        },
        config: {
          display: {
            blocks: {
              upi: {
                name: 'Pay using UPI',
                instruments: [{ method: 'upi' }],
              },
            },
            sequence: ['block.upi'],
            preferences: {
              show_default_blocks: true,
            },
          },
        },
        theme: {
          color: '#ff4d00',
          backdrop_color: 'rgba(17, 24, 39, 0.55)',
        },
        handler: async (response) => {
          try {
            await axios.post(
              `/api/booking/${bookingDetails.bookingId}/verify-payment`,
              {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              },
              { headers: getAuthHeaders(), withCredentials: true }
            );
            setPaymentId(response.razorpay_payment_id || '');
            setPaymentComplete(true);
          } catch (verifyErr) {
            setUpiError(
              verifyErr?.response?.data?.message ||
                'Payment succeeded but signature verification failed. Please contact support.'
            );
          } finally {
            setUpiLoading(false);
          }
        },
        modal: {
          ondismiss: () => {
            setUpiLoading(false);
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (failResp) => {
        setUpiError(failResp?.error?.description || 'Payment failed. Please try again.');
        setUpiLoading(false);
      });
      rzp.open();
    } catch (err) {
      setUpiError(err?.response?.data?.message || 'Unable to start Razorpay checkout. Please try again.');
      setUpiLoading(false);
    }
  };

  const renderPaymentForm = () => {
    if (error) {
      return (
        <Alert severity="error" sx={{ borderRadius: 2 }}>
          {error}
          <Box sx={{ mt: 2 }}>
            <Button variant="contained" color="primary" onClick={() => navigate('/vehicles')}>
              Return to Vehicles
            </Button>
          </Box>
        </Alert>
      );
    }

    if (paymentComplete) {
      return (
        <Box>
          <Alert severity="success" sx={{ mb: 3, borderRadius: 2 }}>
            Payment successful! Your booking has been confirmed.
          </Alert>

          <Box
            sx={{
              bgcolor: '#fff3ed',
              border: '1px solid #ffd6c2',
              p: 3,
              borderRadius: 3,
              mb: 3,
            }}
          >
            <Typography variant="h6" fontWeight={700} color="#1f2937" gutterBottom>
              Booking Confirmation
            </Typography>
            <Typography variant="body1" color="#1f2937" gutterBottom>
              <strong>Vehicle:</strong> {bookingDetails?.vehicleDetails}
            </Typography>
            {paymentId && (
              <Typography variant="body2" color="#4b5563" gutterBottom>
                <strong>Payment ID:</strong> {paymentId}
              </Typography>
            )}
            <Typography variant="body1" color="#ff4d00" fontWeight={700}>
              <strong>Amount Paid:</strong> ₹{bookingDetails?.totalAmount}
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
            <Button
              variant="contained"
              color="primary"
              onClick={() => navigate('/my-bookings')}
              sx={{ fontWeight: 700, borderRadius: 2, px: 3 }}
            >
              View My Bookings
            </Button>
            <Button
              variant="outlined"
              color="primary"
              onClick={() => navigate('/vehicles')}
              sx={{ fontWeight: 700, borderRadius: 2, px: 3 }}
            >
              Book Another Vehicle
            </Button>
          </Box>
        </Box>
      );
    }

    return (
      <RazorpayForm
        onLaunchRazorpay={launchRazorpayCheckout}
        bookingDetails={bookingDetails}
        loading={upiLoading}
        upiError={upiError}
      />
    );
  };

  return (
    <ThemeProvider theme={theme}>
      <div className="payment-page">
        <Navbar className="payment-navbar" expand="lg">
          <BsContainer>
            <Navbar.Brand as={Link} to="/">
              <img src={logo} alt="Logo" width="80" height="80" className="d-inline-block align-top" />
            </Navbar.Brand>
            <Navbar.Toggle aria-controls="payment-navbar-nav" />
            <Navbar.Collapse id="payment-navbar-nav">
              <Nav className="me-auto">
                <Nav.Link as={Link} to="/" className="payment-nav-link">Home</Nav.Link>
                <Nav.Link as={Link} to="/vehicles" className="payment-nav-link">Vehicles</Nav.Link>
                <Nav.Link as={Link} to="/userDetails" className="payment-nav-link">
                  {isAdmin ? 'User Dashboard' : 'Dashboard'}
                </Nav.Link>
                {isAdmin && (
                  <Nav.Link as={Link} to="/admin" className="payment-nav-link">Admin Dashboard</Nav.Link>
                )}
                <Nav.Link as={Link} to="/my-bookings" className="payment-nav-link">My Bookings</Nav.Link>
                <Nav.Link as={Link} to="/About" className="payment-nav-link">About Us</Nav.Link>
              </Nav>
              <ProfileMenu />
            </Navbar.Collapse>
          </BsContainer>
        </Navbar>

        <section className="payment-hero">
          <BsContainer>
            <span className="payment-badge">Secure Checkout</span>
            <h1>Payment Gateway</h1>
            <p>Complete your payment safely to confirm your vehicle reservation.</p>
          </BsContainer>
        </section>

        <main className="payment-main">
          <div className="payment-card-shell">
            {bookingDetails && !error && !paymentComplete && (
              <div className="payment-summary-bar">
                <span className="payment-summary-vehicle">
                  Booking: {bookingDetails.vehicleDetails}
                </span>
                <span className="payment-summary-amount">
                  ₹{bookingDetails.totalAmount}
                </span>
              </div>
            )}
            {renderPaymentForm()}
          </div>
        </main>

        <Footer />
      </div>
    </ThemeProvider>
  );
};

export default Paymentg;
