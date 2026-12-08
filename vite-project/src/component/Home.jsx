import { Container, Row, Col, Button, Navbar, Nav } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import logo from './logo.png';
import carVideo from './car1.mp4';
import './Home.css';
import Footer from './Footer';
import ProfileMenu from './ProfileMenu';
import { getStoredUser } from '../utils/authHeaders';

const services = [
  {
    tag: 'Four-Wheelers',
    title: 'Car Rentals',
    description:
      'Choose from well-maintained hatchbacks, sedans, and SUVs tailored for daily commutes, business travel, and family road trips.',
    linkLabel: 'Explore Cars',
    to: '/vehicles?type=car',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
        <circle cx="7" cy="17" r="2" />
        <path d="M9 17h6" />
        <circle cx="17" cy="17" r="2" />
      </svg>
    ),
  },
  {
    tag: 'Two-Wheelers',
    title: 'Bike Rentals',
    description:
      'Beat city traffic effortlessly with fuel-efficient scooters and agile motorcycles inspected for smooth, reliable two-wheel rides.',
    linkLabel: 'Explore Bikes',
    to: '/vehicles?type=bike',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="18.5" cy="17.5" r="3.5" />
        <circle cx="5.5" cy="17.5" r="3.5" />
        <circle cx="15" cy="5" r="1" />
        <path d="M12 17.5V14l-3-3 4-3 2 3h2" />
      </svg>
    ),
  },
  {
    tag: 'Instant Reserve',
    title: 'Easy Online Booking',
    description:
      'Check live vehicle availability, calculate transparent daily rates upfront, and complete secure digital payments in just a few clicks.',
    linkLabel: 'Book Now',
    to: '/vehicles',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
        <path d="m9 16 2 2 4-4" />
      </svg>
    ),
  },
];

const steps = [
  {
    number: '01',
    title: 'Sign Up',
    description: 'Create your account or sign in with Google in seconds to unlock instant bookings.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <line x1="19" y1="8" x2="19" y2="14" />
        <line x1="22" y1="11" x2="16" y2="11" />
      </svg>
    ),
  },
  {
    number: '02',
    title: 'Choose Vehicle',
    description: 'Filter available cars and bikes, inspect RC details, and compare transparent daily rates.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
    ),
  },
  {
    number: '03',
    title: 'Book & Pay',
    description: 'Pick your rental dates, review the total cost upfront, and confirm with secure payment.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
        <line x1="1" y1="10" x2="23" y2="10" />
      </svg>
    ),
  },
  {
    number: '04',
    title: 'Enjoy Ride',
    description: 'Pick up your verified vehicle and hit the road with 24/7 customer assistance.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    ),
  },
];

function Home() {
  const currentUser = getStoredUser();
  const isLoggedIn = currentUser !== null;
  const isAdmin = currentUser?.isAdmin === true;
  const heroRoute = isLoggedIn ? '/vehicles' : '/sign-up';

  return (
    <div className="home-page">
      <Navbar className="navbar" expand="lg">
        <Container>
          <Navbar.Brand as={Link} to="/">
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
              <Nav.Link as={Link} to="/" className="nav-link">Home</Nav.Link>
              <Nav.Link as={Link} to="/About" className="nav-link">About Us</Nav.Link>
              <Nav.Link as={Link} to="/Contact" className="nav-link">Contact</Nav.Link>
              <Nav.Link as={Link} to="/Terms" className="nav-link">Terms of Service</Nav.Link>
            </Nav>
            {isLoggedIn ? (
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <Nav.Link as={Link} to="/userDetails" className="nav-link p-0">
                  <Button className="auth-button">{isAdmin ? 'User Dashboard' : 'My Dashboard'}</Button>
                </Nav.Link>
                {isAdmin && (
                  <Nav.Link as={Link} to="/admin" className="nav-link p-0">
                    <Button className="auth-button">Admin Dashboard</Button>
                  </Nav.Link>
                )}
                <ProfileMenu />
              </div>
            ) : (
              <>
                <Nav.Link as={Link} to="/sign-in" className="nav-link">
                  <Button className="auth-button">Sign In</Button>
                </Nav.Link>
                <Nav.Link as={Link} to="/sign-up" className="nav-link">
                  <Button className="auth-button">Sign Up</Button>
                </Nav.Link>
              </>
            )}
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <div className="hero-section">
        <video
          className="hero-bg-video"
          src={carVideo}
          autoPlay
          loop
          muted
          playsInline
          aria-hidden="true"
        />
        <div className="hero-overlay" aria-hidden="true" />
        <Container className="hero-content">
          <Row className="align-items-center">
            <Col md={6}>
              <h1>Vehicle Rental System</h1>
              <p className="text-white">
                Rent cars and bikes for your journey with ease. We provide the best vehicles at affordable prices.
              </p>
              <Link to={heroRoute}>
                <Button className="cta-button">
                  {isLoggedIn ? 'Browse Vehicles' : 'Get Started'}
                </Button>
              </Link>
            </Col>
            <Col md={6} className="hero-image" />
          </Row>
        </Container>
      </div>

      {/* Our Services Section */}
      <section className="features-section">
        <Container>
          <div className="home-section-header text-center">
            <span className="home-section-eyebrow">Our Services</span>
            <h2 className="home-section-heading">Everything You Need for a Smooth Ride</h2>
            <p className="home-section-subtitle">
              Dependable cars, agile two-wheelers, and instant booking designed around your schedule.
            </p>
          </div>

          <Row className="g-4">
            {services.map((service) => (
              <Col key={service.title} md={4}>
                <div className="home-service-card">
                  <div className="home-service-top">
                    <div className="home-service-icon" aria-hidden="true">
                      {service.icon}
                    </div>
                    <span className="home-service-tag">{service.tag}</span>
                  </div>
                  <h3 className="home-service-title">{service.title}</h3>
                  <p className="home-service-desc">{service.description}</p>
                  <Link to={service.to} className="home-service-link">
                    {service.linkLabel} &rarr;
                  </Link>
                </div>
              </Col>
            ))}
          </Row>
        </Container>
      </section>

      {/* How It Works Section */}
      <section className="how-it-works">
        <Container>
          <div className="home-section-header text-center">
            <span className="home-section-eyebrow">How It Works</span>
            <h2 className="home-section-heading">On the Road in Four Simple Steps</h2>
            <p className="home-section-subtitle">
              From creating your account to picking up your keys, every step is built to be fast and transparent.
            </p>
          </div>

          <div className="home-steps-grid">
            {steps.map((step) => (
              <div key={step.number} className="home-step-card">
                <div className="home-step-top">
                  <span className="home-step-badge">{step.number}</span>
                  <div className="home-step-icon" aria-hidden="true">
                    {step.icon}
                  </div>
                </div>
                <h3 className="home-step-title">{step.title}</h3>
                <p className="home-step-desc">{step.description}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <Footer />
    </div>
  );
}

export default Home;
