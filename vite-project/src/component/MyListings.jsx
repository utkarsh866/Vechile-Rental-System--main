import { useEffect, useState } from 'react';
import axios from 'axios';
import { Badge, Container, Nav, Navbar } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import logo from './logo.png';
import Footer from './Footer';
import ProfileMenu from './ProfileMenu';
import { Preloader } from './Preloader';
import { getStoredUser, getVehicleOwnerInfo } from '../utils/authHeaders';
import { resolveVehicleImageUrl } from '../utils/firebaseStorage';
import './AvailableVehicles.css';

export default function MyListings() {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);

  const currentUser = getStoredUser();
  const isAdmin = currentUser?.isAdmin === true;

  useEffect(() => {
    const fetchVehicles = async () => {
      try {
        setLoading(true);
        const result = await axios.get('http://localhost:5000/getImage');
        const all = result.data?.data || [];
        setVehicles(all.filter((v) => getVehicleOwnerInfo(v, currentUser).isOwnListing));
      } catch (error) {
        console.error('Error fetching my listings:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchVehicles();
  }, []);

  return (
    <div className="vehicles-page">
      <Navbar className="vehicles-navbar" expand="lg">
        <Container>
          <Navbar.Brand as={Link} to="/">
            <img src={logo} alt="Logo" width="80" height="80" className="d-inline-block align-top" />
          </Navbar.Brand>
          <Navbar.Toggle aria-controls="my-listings-navbar-nav" />
          <Navbar.Collapse id="my-listings-navbar-nav">
            <Nav className="me-auto">
              <Nav.Link as={Link} to="/" className="vehicles-nav-link">Home</Nav.Link>
              <Nav.Link as={Link} to="/vehicles" className="vehicles-nav-link">Vehicles</Nav.Link>
              <Nav.Link as={Link} to="/userDetails" className="vehicles-nav-link">
                {isAdmin ? 'User Dashboard' : 'Dashboard'}
              </Nav.Link>
              {isAdmin && (
                <Nav.Link as={Link} to="/admin" className="vehicles-nav-link">Admin Dashboard</Nav.Link>
              )}
              <Nav.Link as={Link} to="/my-bookings" className="vehicles-nav-link">My Bookings</Nav.Link>
              <Nav.Link as={Link} to="/About" className="vehicles-nav-link">About Us</Nav.Link>
              <Nav.Link as={Link} to="/Contact" className="vehicles-nav-link">Contact</Nav.Link>
            </Nav>
            <div className="vehicles-nav-actions">
              <ProfileMenu />
            </div>
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <section className="vehicles-hero">
        <Container>
          <h1>My Listings</h1>
          <p>
            View all vehicles you have listed for other users to rent and track their availability.
          </p>
        </Container>
      </section>

      <main className="vehicles-main">
        <Container>
          <div className="vehicles-toolbar">
            <div className="vehicles-count">
              Showing {vehicles.length} {vehicles.length === 1 ? 'listing' : 'listings'}
            </div>
            <Link to="/createpost" className="btn vehicles-btn-primary">
              + Add Vehicle
            </Link>
          </div>

          {loading ? (
            <Preloader inline />
          ) : vehicles.length === 0 ? (
            <div className="vehicles-empty">
              <h3>No listed vehicles yet</h3>
              <p>Add your car or bike so other users can rent it.</p>
              <Link to="/createpost" className="btn vehicles-btn-primary mt-2">
                + Add Vehicle
              </Link>
            </div>
          ) : (
            <div className="vehicles-grid">
              {vehicles.map((data) => (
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
                    <div className="vehicle-meta-row mb-2">
                      <strong>RC Number:</strong> {data.detail}
                    </div>
                    {data.ownerPhone && (
                      <div className="vehicle-meta-row mb-2">
                        <strong>Contact:</strong> {data.ownerPhone}
                      </div>
                    )}
                    <div className="my-listing-status-note mt-auto">
                      {data.isAvailable ? 'Live for Renters' : 'Currently Booked by Renter'}
                    </div>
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
