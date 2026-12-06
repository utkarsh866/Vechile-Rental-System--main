import { useEffect, useState } from 'react';
import axios from 'axios';
import { Badge, Container, Nav, Navbar } from 'react-bootstrap';
import { Link, useSearchParams } from 'react-router-dom';
import logo from './logo.png';
import Footer from './Footer';
import ProfileMenu from './ProfileMenu';
import { Preloader } from './Preloader';
import { getStoredUser, getVehicleOwnerInfo } from '../utils/authHeaders';
import { resolveVehicleImageUrl } from '../utils/firebaseStorage';
import './AvailableVehicles.css';

function normalizeType(param) {
  if (param === 'car' || param === 'bike') return param;
  return 'all';
}

export default function AvailableVehicles() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState(() => normalizeType(searchParams.get('type')));

  const currentUser = getStoredUser();
  const isLoggedIn = currentUser !== null;
  const isAdmin = currentUser?.isAdmin === true;

  useEffect(() => {
    setFilter(normalizeType(searchParams.get('type')));
  }, [searchParams]);

  useEffect(() => {
    const fetchVehicles = async () => {
      try {
        setLoading(true);
        const result = await axios.get('http://localhost:5000/getImage');
        setVehicles(result.data?.data || []);
      } catch (error) {
        console.error('Error fetching vehicles:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchVehicles();
  }, []);

  const handleFilterChange = (e) => {
    const nextFilter = e.target.value;
    setFilter(nextFilter);
    if (nextFilter === 'all') {
      setSearchParams({});
    } else {
      setSearchParams({ type: nextFilter });
    }
  };

  const browseVehicles = vehicles.filter(
    (v) => !getVehicleOwnerInfo(v, currentUser).isOwnListing
  );

  const filteredVehicles =
    filter === 'all'
      ? browseVehicles
      : browseVehicles.filter((v) => v.vehicleType === filter);

  const headingLabel =
    filter === 'car'
      ? 'Available Cars'
      : filter === 'bike'
        ? 'Available Bikes'
        : 'Available Vehicles';

  return (
    <div className="vehicles-page">
      <Navbar className="vehicles-navbar" expand="lg">
        <Container>
          <Navbar.Brand as={Link} to="/">
            <img src={logo} alt="Logo" width="80" height="80" className="d-inline-block align-top" />
          </Navbar.Brand>
          <Navbar.Toggle aria-controls="vehicles-navbar-nav" />
          <Navbar.Collapse id="vehicles-navbar-nav">
            <Nav className="me-auto">
              <Nav.Link as={Link} to="/" className="vehicles-nav-link">Home</Nav.Link>
              <Nav.Link as={Link} to="/vehicles" className="vehicles-nav-link active">Vehicles</Nav.Link>
              {isLoggedIn && (
                <>
                  <Nav.Link as={Link} to="/userDetails" className="vehicles-nav-link">
                    {isAdmin ? 'User Dashboard' : 'Dashboard'}
                  </Nav.Link>
                  {isAdmin && (
                    <Nav.Link as={Link} to="/admin" className="vehicles-nav-link">Admin Dashboard</Nav.Link>
                  )}
                  <Nav.Link as={Link} to="/my-bookings" className="vehicles-nav-link">My Bookings</Nav.Link>
                </>
              )}
              <Nav.Link as={Link} to="/About" className="vehicles-nav-link">About Us</Nav.Link>
              <Nav.Link as={Link} to="/Contact" className="vehicles-nav-link">Contact</Nav.Link>
            </Nav>

            <div className="vehicles-nav-actions">
              {isLoggedIn ? (
                <ProfileMenu />
              ) : (
                <>
                  <Link to="/sign-in" className="btn vehicles-btn-outline">Sign In</Link>
                  <Link to="/sign-up" className="btn vehicles-btn-primary">Sign Up</Link>
                </>
              )}
            </div>
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <section className="vehicles-hero">
        <Container>
          <h1>{headingLabel}</h1>
          <p>
            Browse live availability, transparent daily pricing, and book your ride in minutes.
          </p>
        </Container>
      </section>

      <main className="vehicles-main">
        <Container>
          <div className="vehicles-toolbar">
            <div className="vehicles-filter-group">
              <label htmlFor="vehicle-type-filter">Filter by Type:</label>
              <select
                id="vehicle-type-filter"
                className="vehicles-filter-select"
                value={filter}
                onChange={handleFilterChange}
              >
                <option value="all">All Vehicles</option>
                <option value="car">Cars Only</option>
                <option value="bike">Bikes Only</option>
              </select>
            </div>
            <div className="vehicles-count">
              Showing {filteredVehicles.length} {filteredVehicles.length === 1 ? 'vehicle' : 'vehicles'}
            </div>
          </div>

          {loading ? (
            <Preloader inline />
          ) : filteredVehicles.length === 0 ? (
            <div className="vehicles-empty">
              <h3>No vehicles found</h3>
              <p>Try switching the filter or check back soon for newly listed vehicles.</p>
            </div>
          ) : (
            <div className="vehicles-grid">
              {filteredVehicles.map((data) => (
                <div className="vehicle-item-card" key={data._id}>
                  <div className="vehicle-img-box">
                    <img
                      src={resolveVehicleImageUrl(data.image)}
                      alt={data.description || 'Vehicle'}
                    />
                    <div className="vehicle-status-wrap">
                      <Badge bg={data.isAvailable ? 'success' : 'danger'}>
                        {data.isAvailable ? 'Available' : 'Booked'}
                      </Badge>
                      {!data.isAvailable && data.availableFrom && (
                        <span className="vehicle-avail-date">
                          Free: {new Date(data.availableFrom).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="vehicle-card-body">
                    <span className="vehicle-type-pill">
                      {data.vehicleType === 'bike' ? 'Two-Wheeler • Bike' : 'Four-Wheeler • Car'}
                    </span>
                    <h3>{data.description}</h3>
                    <div className="vehicle-meta-row">
                      <strong>Price:</strong> ₹{data.price}/day
                    </div>
                    <div className="vehicle-meta-row mb-3">
                      <strong>RC Number:</strong> {data.detail}
                    </div>
                    {data.isAvailable ? (
                      <Link to={`/booking/${data._id}`} className="mt-auto">
                        <button type="button" className="vehicle-book-btn">
                          Book Now
                        </button>
                      </Link>
                    ) : (
                      <button type="button" className="vehicle-book-btn mt-auto" disabled>
                        Currently Booked
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Container>
      </main>

      <Footer />
    </div>
  );
}
