import { Container, Row, Col, Button, Navbar, Nav } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import logo from './logo.png';
import carImg from './car1.jpg';
import bikeImg from './bike.jpg';
import Footer from './Footer';
import ProfileMenu from './ProfileMenu';
import { getStoredUser } from '../utils/authHeaders';
import './AboutUs.css';

const coreValues = [
  {
    title: 'Well-Maintained Fleet',
    description:
      'Every car and bike undergoes routine safety inspections, thorough sanitization, and performance checks before each trip.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    ),
  },
  {
    title: 'Transparent Pricing',
    description:
      'Clear daily and hourly rates with zero hidden fees. Know your exact total upfront before confirming your reservation.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8" />
        <path d="M12 18V6" />
      </svg>
    ),
  },
  {
    title: 'Instant Online Booking',
    description:
      'Browse available vehicles, pick your schedule, and complete secure payments in minutes from any device.',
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
  {
    title: 'Dedicated Support',
    description:
      'From choosing the right vehicle to roadside assistance, our support team is ready to help whenever you need us.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
      </svg>
    ),
  },
];

const stats = [
  { value: '500+', label: 'Successful Rides' },
  { value: '50+', label: 'Cars & Bikes' },
  { value: '24/7', label: 'Customer Support' },
  { value: '100%', label: 'Verified Vehicles' },
];

const AboutUs = () => {
  const currentUser = getStoredUser();
  const isLoggedIn = currentUser !== null;
  const isAdmin = currentUser?.isAdmin === true;

  return (
    <div className="about-page">
      {/* Top Navbar */}
      <Navbar className="about-navbar" expand="lg">
        <Container>
          <Navbar.Brand as={Link} to="/">
            <img
              src={logo}
              alt="Vehicle Rental System Logo"
              width="80"
              height="80"
              className="d-inline-block align-top"
            />
          </Navbar.Brand>
          <Navbar.Toggle aria-controls="about-navbar-nav" />
          <Navbar.Collapse id="about-navbar-nav">
            <Nav className="me-auto">
              <Nav.Link as={Link} to="/" className="about-nav-link">Home</Nav.Link>
              <Nav.Link as={Link} to="/About" className="about-nav-link active">About Us</Nav.Link>
              <Nav.Link as={Link} to="/Contact" className="about-nav-link">Contact</Nav.Link>
              <Nav.Link as={Link} to="/Terms" className="about-nav-link">Terms</Nav.Link>
            </Nav>
            <div className="about-nav-actions">
              {isLoggedIn ? (
                <>
                  <Link to="/userDetails" className="btn about-btn-outline">
                    {isAdmin ? 'User Dashboard' : 'Dashboard'}
                  </Link>
                  {isAdmin && (
                    <Link to="/admin" className="btn about-btn-primary">
                      Admin Dashboard
                    </Link>
                  )}
                  <ProfileMenu />
                </>
              ) : (
                <>
                  <Link to="/sign-in" className="btn about-btn-outline">
                    Sign In
                  </Link>
                  <Link to="/sign-up" className="btn about-btn-primary">
                    Sign Up
                  </Link>
                </>
              )}
            </div>
          </Navbar.Collapse>
        </Container>
      </Navbar>

      {/* Hero Section */}
      <section className="about-hero">
        <Container>
          <div className="about-hero-inner">
            <span className="about-badge">About Our Platform</span>
            <h1 className="about-hero-title">
              Reliable Mobility Built Around Your Journey
            </h1>
            <p className="about-hero-subtitle">
              Welcome to Vehicle Rental System — your trusted partner for convenient,
              affordable, and stress-free car and bike rentals. Whether you are commuting
              across the city, heading to a business meeting, or planning a weekend getaway,
              we put the right keys in your hands.
            </p>
            <div className="about-hero-cta">
              <Link
                to="/vehicles"
                className="btn about-btn-white"
              >
                Browse Vehicles
              </Link>
              <Link to="/Contact" className="btn about-btn-ghost">
                Contact Us
              </Link>
            </div>
          </div>
        </Container>
      </section>

      {/* Stats Bar */}
      <section className="about-stats-section">
        <Container>
          <div className="about-stats-grid">
            {stats.map((item) => (
              <div key={item.label} className="about-stat-card">
                <div className="about-stat-value">{item.value}</div>
                <div className="about-stat-label">{item.label}</div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Story & Mission Section */}
      <section className="about-story-section">
        <Container>
          <Row className="align-items-center g-5">
            <Col lg={6}>
              <span className="section-eyebrow">Who We Are</span>
              <h2 className="section-heading">
                Making Every Mile Simple, Safe, and Accessible
              </h2>
              <p className="section-text">
                Vehicle Rental System was created to bridge the gap between everyday
                travelers and dependable transportation. Traditional rental processes often
                come with paperwork delays, unclear pricing, and limited availability. We
                streamlined the entire experience into one clean digital platform.
              </p>
              <p className="section-text">
                From fuel-efficient city bikes to comfortable family cars, every vehicle
                on our platform is maintained to strict safety and cleanliness standards so
                you can focus on the road ahead.
              </p>

              <div className="mission-vision-grid">
                <div className="mv-box">
                  <h3>Our Mission</h3>
                  <p>
                    Deliver seamless, transparent, and budget-friendly vehicle rentals
                    tailored to every commuter and traveler.
                  </p>
                </div>
                <div className="mv-box">
                  <h3>Our Vision</h3>
                  <p>
                    Become the most trusted urban mobility choice by combining smart
                    booking technology with reliable fleet quality.
                  </p>
                </div>
              </div>
            </Col>

            <Col lg={6}>
              <div className="about-visual-card">
                <img
                  src={carImg}
                  alt="Modern rental car ready for departure"
                  className="about-visual-main-img"
                />
                <div className="about-visual-floating-card">
                  <img
                    src={logo}
                    alt="Vehicle Rental System"
                    className="about-floating-logo"
                  />
                  <div>
                    <div className="floating-title">Cars &amp; Two-Wheelers</div>
                    <div className="floating-sub">Ready for instant reservation</div>
                  </div>
                </div>
              </div>
            </Col>
          </Row>
        </Container>
      </section>

      {/* Core Values Section */}
      <section className="about-values-section">
        <Container>
          <div className="text-center about-section-header">
            <span className="section-eyebrow">Why Choose Us</span>
            <h2 className="section-heading">Designed for Peace of Mind</h2>
            <p className="section-subtitle">
              Everything we do revolves around reliability, clarity, and comfort on every trip.
            </p>
          </div>

          <Row className="g-4">
            {coreValues.map((value) => (
              <Col key={value.title} md={6} lg={3}>
                <div className="about-value-card">
                  <div className="value-icon-wrap">{value.icon}</div>
                  <h3 className="value-title">{value.title}</h3>
                  <p className="value-desc">{value.description}</p>
                </div>
              </Col>
            ))}
          </Row>
        </Container>
      </section>

      {/* Fleet Preview Section */}
      <section className="about-fleet-section">
        <Container>
          <div className="text-center about-section-header">
            <span className="section-eyebrow">Our Fleet</span>
            <h2 className="section-heading">Vehicles for Every Purpose</h2>
          </div>

          <Row className="g-4">
            <Col md={6}>
              <div className="fleet-card">
                <div className="fleet-img-wrap">
                  <img src={carImg} alt="Car Rentals" />
                  <span className="fleet-tag">Four-Wheelers</span>
                </div>
                <div className="fleet-body">
                  <h3>Car Rentals</h3>
                  <p>
                    Spacious hatchbacks, sedans, and SUVs ideal for family road trips,
                    business travel, and comfortable daily rides.
                  </p>
                  <Link
                    to="/vehicles?type=car"
                    className="fleet-link"
                  >
                    Explore Cars &rarr;
                  </Link>
                </div>
              </div>
            </Col>

            <Col md={6}>
              <div className="fleet-card">
                <div className="fleet-img-wrap">
                  <img src={bikeImg} alt="Bike Rentals" />
                  <span className="fleet-tag">Two-Wheelers</span>
                </div>
                <div className="fleet-body">
                  <h3>Bike Rentals</h3>
                  <p>
                    Agile motorcycles and scooters built for quick city commutes, solo
                    explorations, and beating everyday traffic effortlessly.
                  </p>
                  <Link
                    to="/vehicles?type=bike"
                    className="fleet-link"
                  >
                    Explore Bikes &rarr;
                  </Link>
                </div>
              </div>
            </Col>
          </Row>
        </Container>
      </section>

      {/* Bottom CTA Banner */}
      <section className="about-cta-banner">
        <Container>
          <div className="cta-banner-box">
            <div>
              <h2>Ready to Start Your Next Ride?</h2>
              <p>
                Create an account in seconds or reach out to our team for custom rental
                inquiries.
              </p>
            </div>
            <div className="cta-banner-actions">
              <Link
                to={isLoggedIn ? '/vehicles' : '/sign-up'}
                className="btn about-btn-white"
              >
                {isLoggedIn ? 'Book a Vehicle' : 'Register Now'}
              </Link>
              <Link to="/Contact" className="btn about-btn-ghost">
                Get in Touch
              </Link>
            </div>
          </div>
        </Container>
      </section>

      <Footer />
    </div>
  );
};

export default AboutUs;
