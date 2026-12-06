import { Navbar, Container, Nav, Form, FormControl, Button, Badge } from 'react-bootstrap';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import logo from './logo.png';
import bike from './bike.jpg';
import car from './car.png';
import './userdetail.css';
import { useState, useEffect, useRef } from 'react';
import Footer from './Footer';
import ProfileMenu from './ProfileMenu';
import HeroThreeCanvas from './HeroThreeCanvas';
import { Preloader } from './Preloader';
import { getAuthHeaders, getVehicleOwnerInfo } from '../utils/authHeaders';
import { resolveVehicleImageUrl } from '../utils/firebaseStorage';

const HERO_SLIDES = [
  {
    id: 'all',
    eyebrow: 'Cars & Bikes',
    titlePrefix: 'Welcome to ',
    titleHighlight: 'Vehicle Rental',
    titleSuffix: ' System',
    subtitle: 'Rent Your Dream Ride, Anytime, Anywhere',
    ctaLabel: 'Explore Vehicles',
    ctaTo: '/vehicles',
    type: 'combo',
  },
  {
    id: 'cars',
    eyebrow: 'Four-Wheelers',
    titlePrefix: 'Drive ',
    titleHighlight: 'Comfortable Cars',
    titleSuffix: ' On Demand',
    subtitle: 'Hatchbacks, sedans, and SUVs for daily commutes and weekend getaways.',
    ctaLabel: 'Explore Cars',
    ctaTo: '/vehicles?type=car',
    type: 'car',
  },
  {
    id: 'bikes',
    eyebrow: 'Two-Wheelers',
    titlePrefix: 'Ride ',
    titleHighlight: 'Agile Bikes',
    titleSuffix: ' Anywhere',
    subtitle: 'Beat city traffic with well-maintained motorcycles and scooters.',
    ctaLabel: 'Explore Bikes',
    ctaTo: '/vehicles?type=bike',
    type: 'bike',
  },
];

function getBookingBadgeClass(status) {
  switch (status) {
    case 'confirmed': return 'info';
    case 'ongoing': return 'primary';
    case 'completed': return 'success';
    case 'cancelled': return 'danger';
    default: return 'warning';
  }
}

function UserDetails() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const [vehicles, setVehicles] = useState([]);
  const [vehiclesLoading, setVehiclesLoading] = useState(true);
  const [bookings, setBookings] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(true);

  const vehiclesTrackRef = useRef(null);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (userData) {
      try {
        const parsedUser = JSON.parse(userData);
        setUser(parsedUser);
        const uid = parsedUser._id || parsedUser.id;
        if (uid) {
          fetchUserBookings(uid);
        } else {
          setBookingsLoading(false);
        }
      } catch (error) {
        console.error('Error parsing user data:', error);
        navigate('/sign-in');
      }
    } else {
      navigate('/sign-in');
    }

    fetchVehicles();
  }, [navigate]);

  useEffect(() => {
    if (isPaused) return undefined;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [isPaused]);

  const fetchVehicles = async () => {
    try {
      setVehiclesLoading(true);
      const res = await axios.get('http://localhost:5000/getImage');
      setVehicles(res.data?.data || []);
    } catch (error) {
      console.error('Error fetching vehicles:', error);
    } finally {
      setVehiclesLoading(false);
    }
  };

  const fetchUserBookings = async (uid) => {
    try {
      setBookingsLoading(true);
      const res = await axios.get(`/api/booking/user/${uid}`, {
        headers: getAuthHeaders(),
        withCredentials: true,
      });
      setBookings(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      console.error('Error fetching user bookings:', error);
      setBookings([]);
    } finally {
      setBookingsLoading(false);
    }
  };

  const handleSlideStep = (delta) => {
    setActiveSlide((prev) => (prev + delta + HERO_SLIDES.length) % HERO_SLIDES.length);
  };

  const scrollVehicles = (direction) => {
    if (!vehiclesTrackRef.current) return;
    vehiclesTrackRef.current.scrollBy({
      left: direction * 320,
      behavior: 'smooth',
    });
  };

  const navLinkStyle = {
    fontWeight: 'bold',
  };

  const currentSlide = HERO_SLIDES[activeSlide];
  const availableVehicles = vehicles.filter(
    (v) => !getVehicleOwnerInfo(v, user).isOwnListing
  );
  const myListings = vehicles.filter(
    (v) => getVehicleOwnerInfo(v, user).isOwnListing
  );

  return (
    <div className='usewrap'>
      <Navbar className='navbar' expand="lg">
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
              <Nav.Link as={Link} to="/" style={navLinkStyle}>Home</Nav.Link>
              <Nav.Link as={Link} to="/contact" style={navLinkStyle}>Contact</Nav.Link>
              <Nav.Link as={Link} to="/About" style={navLinkStyle}>
                About Us
              </Nav.Link>
              <Nav.Link as={Link} to="/Terms" style={navLinkStyle}>
                Terms and Policy
              </Nav.Link>
              <Nav.Link as={Link} to="/my-bookings" style={navLinkStyle}>My Bookings</Nav.Link>
              {user?.isAdmin !== true && (
                <Nav.Link as={Link} to="/ai-inspection" style={navLinkStyle}>Driving License KYC</Nav.Link>
              )}
              {user?.isAdmin === true && (
                <Nav.Link as={Link} to="/admin" style={navLinkStyle}>Admin Dashboard</Nav.Link>
              )}
              <Nav.Link href="https://www.carinfo.app/rc-search" target="_blank" style={navLinkStyle}> RC Details </Nav.Link>
            </Nav>
            <Form className="d-flex">
              <FormControl
                type="text"
                placeholder="Search"
                className="mr-2"
              />
             <Button variant="outline-success" style={{ backgroundColor: 'orangered', color: 'white' }} className="ms-2">Search</Button>
            </Form>
           <ProfileMenu />
          </Navbar.Collapse>
        </Container>
      </Navbar>

      {/* Hero Carousel with Three.js 3D Car & Bike Canvas (No Static Images) */}
      <section
        className="ud-hero-carousel"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <Container className="ud-hero-container">
          <div className="ud-hero-grid">
            <div className="ud-hero-copy" key={currentSlide.id}>
              <span className="ud-hero-pill">{currentSlide.eyebrow}</span>
              <h1 className="ud-hero-title">
                {currentSlide.titlePrefix}
                <span>{currentSlide.titleHighlight}</span>
                {currentSlide.titleSuffix}
              </h1>
              <p className="ud-hero-subtitle">{currentSlide.subtitle}</p>
              <Link to={currentSlide.ctaTo} className="ud-hero-cta">
                {currentSlide.ctaLabel} &rarr;
              </Link>
            </div>

            <div className="ud-hero-visual">
              <HeroThreeCanvas activeSlide={activeSlide} />
              <span className="ud-3d-hint">Interactive 3D • Drag to rotate</span>
            </div>
          </div>
        </Container>

        <button
          type="button"
          className="ud-carousel-arrow prev"
          aria-label="Previous slide"
          onClick={() => handleSlideStep(-1)}
        >
          &#8249;
        </button>
        <button
          type="button"
          className="ud-carousel-arrow next"
          aria-label="Next slide"
          onClick={() => handleSlideStep(1)}
        >
          &#8250;
        </button>

        <div className="ud-hero-dots" role="tablist" aria-label="Hero slides">
          {HERO_SLIDES.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={idx === activeSlide}
              aria-label={`Slide ${idx + 1}: ${slide.eyebrow}`}
              className={`ud-hero-dot ${idx === activeSlide ? 'active' : ''}`}
              onClick={() => setActiveSlide(idx)}
            />
          ))}
        </div>
      </section>

      {/* Available Vehicles Horizontal Carousel */}
      <section className="ud-vehicles-section">
        <Container>
          <div className="ud-section-head">
            <div>
              <h2 className="ud-section-title">
                Available <span>Vehicles</span>
              </h2>
              <p className="ud-section-sub">Choose from our wide range of cars and bikes</p>
            </div>
            <Link to="/vehicles" className="ud-view-all-btn">
              View All Vehicles &rarr;
            </Link>
          </div>

          {vehiclesLoading ? (
            <Preloader inline />
          ) : availableVehicles.length === 0 ? (
            <div className="ud-vehicles-empty">
              <p>No vehicles available from other owners yet.</p>
              <Link to="/vehicles" className="ud-primary-btn">
                Go to Vehicles &rarr;
              </Link>
            </div>
          ) : (
            <div className="ud-carousel-wrap">
              <button
                type="button"
                className="ud-track-arrow prev"
                aria-label="Scroll vehicles left"
                onClick={() => scrollVehicles(-1)}
              >
                &#8249;
              </button>

              <div className="ud-vehicles-track" ref={vehiclesTrackRef}>
                {availableVehicles.map((v) => (
                  <article className="ud-vehicle-card" key={v._id}>
                    <div className="ud-vehicle-img-wrap">
                      <span className={`ud-avail-pill ${v.isAvailable ? 'available' : 'booked'}`}>
                        <span className="ud-avail-dot" />
                        {v.isAvailable ? 'Available' : 'Booked'}
                      </span>
                      <img
                        src={resolveVehicleImageUrl(v.image)}
                        alt={v.description || 'Vehicle'}
                        onError={(e) => {
                          e.currentTarget.src = v.vehicleType === 'bike' ? bike : car;
                        }}
                      />
                    </div>

                    <div className="ud-vehicle-body">
                      <h3>{v.description}</h3>
                      <div className="ud-vehicle-meta">
                        <span>{v.vehicleType === 'bike' ? '🏍️ Bike' : '🚗 Car'}</span>
                        <span>• RC: {v.detail}</span>
                      </div>
                      <div className="ud-vehicle-price">
                        ₹{Number(v.price || 0).toLocaleString('en-IN')} <span>/ day</span>
                      </div>

                      {v.isAvailable ? (
                        <Link to={`/booking/${v._id}`} className="ud-book-link">
                          <button type="button" className="ud-book-btn">
                            Book Now &rarr;
                          </button>
                        </Link>
                      ) : (
                        <button type="button" className="ud-book-btn ud-book-link" disabled>
                          Currently Booked
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>

              <button
                type="button"
                className="ud-track-arrow next"
                aria-label="Scroll vehicles right"
                onClick={() => scrollVehicles(1)}
              >
                &#8250;
              </button>
            </div>
          )}
        </Container>
      </section>

      {/* My Listings Section */}
      <section className="ud-listings-section">
        <Container>
          <div className="ud-section-head">
            <div>
              <h2 className="ud-section-title">
                My <span>Listings</span>
              </h2>
              <p className="ud-section-sub">Vehicles you added for other users to rent</p>
            </div>
            <div className="d-flex flex-wrap align-items-center gap-2">
              <Link to="/createpost" className="ud-primary-btn">
                + Add Vehicle
              </Link>
              <Link to="/my-listings" className="ud-view-all-btn">
                View All My Listings &rarr;
              </Link>
            </div>
          </div>

          {vehiclesLoading ? (
            <Preloader inline />
          ) : myListings.length === 0 ? (
            <div className="ud-vehicles-empty">
              <p>You haven&apos;t added any vehicles yet.</p>
              <Link to="/createpost" className="ud-primary-btn">
                + Add Vehicle
              </Link>
            </div>
          ) : (
            <div className="ud-vehicles-track">
              {myListings.slice(0, 4).map((v) => (
                <article className="ud-vehicle-card" key={v._id}>
                  <div className="ud-vehicle-img-wrap">
                    <span className={`ud-avail-pill ${v.isAvailable ? 'available' : 'booked'}`}>
                      <span className="ud-avail-dot" />
                      {v.isAvailable ? 'Available' : 'Booked'}
                    </span>
                    <img
                      src={resolveVehicleImageUrl(v.image)}
                      alt={v.description || 'Vehicle'}
                      onError={(e) => {
                        e.currentTarget.src = v.vehicleType === 'bike' ? bike : car;
                      }}
                    />
                  </div>

                  <div className="ud-vehicle-body">
                    <h3>{v.description}</h3>
                    <div className="ud-vehicle-meta">
                      <span>{v.vehicleType === 'bike' ? '🏍️ Bike' : '🚗 Car'}</span>
                      <span>• RC: {v.detail}</span>
                    </div>
                    <div className="ud-vehicle-price">
                      ₹{Number(v.price || 0).toLocaleString('en-IN')} <span>/ day</span>
                    </div>
                    <div className="ud-listing-status-pill mt-auto">
                      {v.isAvailable ? 'Live for Renters' : 'Currently Booked'}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </Container>
      </section>

      {/* My Booking Section */}
      <section className="ud-bookings-section">
        <Container>
          <div className="ud-booking-panel">
            <div className="ud-booking-left">
              <span className="ud-accent-bar" />
              <h2 className="ud-section-title">
                My <span>Booking</span>
              </h2>
              <p className="ud-booking-lead">
                Manage your bookings and check your ride details here.
              </p>
              <Link to="/my-bookings" className="ud-primary-btn">
                View My Bookings &rarr;
              </Link>
            </div>

            <div className="ud-booking-right">
              {bookingsLoading ? (
                <Preloader inline />
              ) : bookings.length === 0 ? (
                <div className="ud-booking-empty">
                  <div className="ud-empty-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="4" width="18" height="18" rx="2" />
                      <line x1="16" y1="2" x2="16" y2="6" />
                      <line x1="8" y1="2" x2="8" y2="6" />
                      <line x1="3" y1="10" x2="21" y2="10" />
                      <circle cx="16" cy="16" r="3" />
                      <path d="M16 14.8V16l.8.8" />
                    </svg>
                  </div>
                  <h3>No Bookings Yet!</h3>
                  <p>Book a vehicle and your bookings will appear here.</p>
                  <Link to="/vehicles" className="ud-primary-btn mt-2">
                    Explore Vehicles &rarr;
                  </Link>
                </div>
              ) : (
                <div className="ud-booking-list">
                  {bookings.slice(0, 3).map((b) => {
                    const owner = b.vehicleId
                      ? getVehicleOwnerInfo(b.vehicleId, user)
                      : { name: '', email: '', phone: '' };

                    return (
                      <div className="ud-booking-row" key={b._id}>
                        <div>
                          <h4>{b.vehicleId?.description || 'Reserved Vehicle'}</h4>
                          <div className="ud-booking-dates">
                            {new Date(b.startDate).toLocaleString('en-IN', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}{' '}
                            &ndash;{' '}
                            {new Date(b.endDate).toLocaleString('en-IN', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}
                          </div>
                          {(owner.name || owner.phone || owner.email) && (
                            <div className="ud-booking-owner">
                              {owner.name && <span><strong>Owner:</strong> {owner.name}</span>}
                              {owner.phone && (
                                <span>
                                  <strong>Contact:</strong> <a href={`tel:${owner.phone}`}>{owner.phone}</a>
                                </span>
                              )}
                              {owner.email && (
                                <span>
                                  <strong>Email:</strong> <a href={`mailto:${owner.email}`}>{owner.email}</a>
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="ud-booking-row-end">
                          <Badge bg={getBookingBadgeClass(b.status)} className="text-capitalize">
                            {b.status}
                          </Badge>
                          <div className="ud-booking-amount">
                            ₹{Number(b.totalAmount || 0).toLocaleString('en-IN')}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </Container>
      </section>

      <Footer />
    </div>
  );
}

export default UserDetails;
