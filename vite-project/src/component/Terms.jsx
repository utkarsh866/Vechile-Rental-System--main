import { Container, Nav, Navbar } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import logo from './logo.png';
import Footer from './Footer';
import ProfileMenu from './ProfileMenu';
import { getStoredUser } from '../utils/authHeaders';
import './Terms.css';

const termsList = [
  {
    title: 'Rental Agreement',
    text: 'By renting a vehicle from us, you agree to all terms and conditions outlined in the rental agreement provided at the time of booking.',
  },
  {
    title: 'Eligibility',
    text: "You must be at least 18 years old and possess a valid driver's license to rent a car or bike.",
  },
  {
    title: 'Reservation & Payment',
    text: 'Reservations are subject to live vehicle availability. Payment is required at the time of reservation or before vehicle pickup.',
  },
  {
    title: 'Rental Period',
    text: 'Rental duration is calculated in 24-hour increments. Late returns beyond the scheduled drop-off time may incur additional charges.',
  },
  {
    title: 'Cancellation Policy',
    text: 'Cancellations made at least 48 hours before the scheduled pickup time qualify for a full refund.',
  },
  {
    title: 'Vehicle Pickup & Return',
    text: 'Please arrive on time for pickup and return. Vehicles must be returned in the same condition as rented; excessive dirt or odors may incur cleaning fees.',
  },
  {
    title: 'Fuel Policy',
    text: 'Vehicles must be returned with the same fuel level as at pickup, or you may opt to pre-purchase fuel at our standard rate.',
  },
  {
    title: 'Insurance Coverage',
    text: 'Optional insurance coverage is available during booking. You may rely on your own valid coverage, but you remain responsible for any uncovered damages.',
  },
  {
    title: 'Maintenance & Mechanical Issues',
    text: 'We inspect and maintain our fleet to high safety standards. Please report any mechanical issue immediately so we can assist you.',
  },
  {
    title: 'Damage & Repairs',
    text: 'In the event of any damage during the rental period, the renter must report it immediately and cover repair or assessed damage costs per the rental agreement. Failure to settle repair costs may result in recovery action.',
  },
  {
    title: 'Governing Law',
    text: 'These terms and policies are governed by applicable local laws (Kanpur Nagar, India), and any disputes will be resolved in the appropriate jurisdiction.',
  },
  {
    title: 'Policy Updates',
    text: 'We may update these terms and policies from time to time. Please review this page for the most current version before booking.',
  },
];

const Terms = () => {
  const currentUser = getStoredUser();
  const isLoggedIn = currentUser !== null;
  const isAdmin = currentUser?.isAdmin === true;

  return (
    <div className="terms-page">
      <Navbar className="terms-navbar" expand="lg">
        <Container>
          <Navbar.Brand as={Link} to="/">
            <img src={logo} alt="Logo" width="80" height="80" className="d-inline-block align-top" />
          </Navbar.Brand>
          <Navbar.Toggle aria-controls="terms-navbar-nav" />
          <Navbar.Collapse id="terms-navbar-nav">
            <Nav className="me-auto">
              <Nav.Link as={Link} to="/" className="terms-nav-link">Home</Nav.Link>
              <Nav.Link as={Link} to="/vehicles" className="terms-nav-link">Vehicles</Nav.Link>
              <Nav.Link as={Link} to="/About" className="terms-nav-link">About Us</Nav.Link>
              <Nav.Link as={Link} to="/Contact" className="terms-nav-link">Contact</Nav.Link>
              <Nav.Link as={Link} to="/Terms" className="terms-nav-link active">Terms</Nav.Link>
            </Nav>
            <div className="terms-nav-actions">
              {isLoggedIn ? (
                <>
                  <Link to="/userDetails" className="btn terms-btn-outline">
                    {isAdmin ? 'User Dashboard' : 'Dashboard'}
                  </Link>
                  {isAdmin && (
                    <Link to="/admin" className="btn terms-btn-primary">Admin Dashboard</Link>
                  )}
                  <ProfileMenu />
                </>
              ) : (
                <>
                  <Link to="/sign-in" className="btn terms-btn-outline">Sign In</Link>
                  <Link to="/sign-up" className="btn terms-btn-primary">Sign Up</Link>
                </>
              )}
            </div>
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <section className="terms-hero">
        <Container>
          <span className="terms-badge">Rental Guidelines</span>
          <h1>Terms and Policies</h1>
          <p>
            Clear, fair guidelines designed to keep every car and bike rental safe,
            transparent, and worry-free.
          </p>
        </Container>
      </section>

      <main className="terms-main">
        <Container>
          <div className="terms-grid">
            {termsList.map((item, idx) => (
              <article className="term-card" key={item.title}>
                <span className="term-num">{String(idx + 1).padStart(2, '0')}</span>
                <div className="term-body">
                  <h2>{item.title}</h2>
                  <p>{item.text}</p>
                </div>
              </article>
            ))}
          </div>

          <div className="terms-support-box">
            <div>
              <h3>Questions about our rental terms?</h3>
              <p>Reach out to our team anytime before confirming your trip.</p>
            </div>
            <div className="terms-support-actions">
              <Link to="/Contact" className="btn terms-btn-outline">Contact Support</Link>
              <Link to="/vehicles" className="btn terms-btn-primary">Browse Vehicles</Link>
            </div>
          </div>
        </Container>
      </main>

      <Footer />
    </div>
  );
};

export default Terms;
