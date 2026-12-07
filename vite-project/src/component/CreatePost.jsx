import { useRef, useState } from "react";
import axios from "axios";
import './post.css';
import { Link } from 'react-router-dom';
import { Navbar, Container, Nav, Alert } from 'react-bootstrap';
import logo from './logo.png';
import Footer from './Footer';
import ProfileMenu from './ProfileMenu';
import { getAuthHeaders, getStoredUser } from '../utils/authHeaders';

function CreatePost() {
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [detail, setDetail] = useState('');
  const [vehicleType, setVehicleType] = useState('car');
  const [image, setImage] = useState(null);
  const [ownerPhone, setOwnerPhone] = useState('');
  const [uploadProgress, setUploadProgress] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState(null);
  const fileInputRef = useRef(null);
  const isAdmin = getStoredUser()?.isAdmin === true;

  const submitImage = async (e) => {
    e.preventDefault();

    if (!image) {
      setStatus({ type: 'danger', text: 'Please select an image to upload.' });
      return;
    }

    const cleanPhone = ownerPhone.trim();
    if (cleanPhone.replace(/\D/g, '').length < 10) {
      setStatus({
        type: 'danger',
        text: 'Please enter a valid contact number (at least 10 digits) so renters can reach you.',
      });
      return;
    }

    const formData = new FormData();
    formData.append('image', image);
    formData.append('description', description);
    formData.append('price', price);
    formData.append('detail', detail);
    formData.append('vehicleType', vehicleType);
    formData.append('ownerPhone', cleanPhone);

    try {
      setSubmitting(true);
      setStatus(null);
      setUploadProgress(0);

      await axios.post('http://localhost:5000/upload', formData, {
        headers: getAuthHeaders(),
        withCredentials: true,
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            setUploadProgress(Math.round((progressEvent.loaded / progressEvent.total) * 100));
          }
        },
      });

      setDescription('');
      setPrice('');
      setDetail('');
      setVehicleType('car');
      setImage(null);
      setOwnerPhone('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setStatus({
        type: 'success',
        text: 'Vehicle added with Cloudinary image storage successfully!',
      });
    } catch (error) {
      console.error("Error uploading vehicle:", error);
      setStatus({
        type: 'danger',
        text: error?.response?.data?.message || error?.message || 'Failed to upload vehicle. Please try again.',
      });
    } finally {
      setSubmitting(false);
      setUploadProgress(null);
    }
  };

  const navLinkStyle = {
    fontWeight: 'bold',
  };

  return (
    <div className="create-post-page">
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
              <Nav.Link as={Link} to="/vehicles" style={navLinkStyle}>Available Vehicles</Nav.Link>
              <Nav.Link as={Link} to="/userDetails" style={navLinkStyle}>{isAdmin ? 'User Dashboard' : 'Dashboard'}</Nav.Link>
              {isAdmin && (
                <Nav.Link as={Link} to="/admin" style={navLinkStyle}>Admin Dashboard</Nav.Link>
              )}
              <Nav.Link as={Link} to="/my-bookings" style={navLinkStyle}>My Bookings</Nav.Link>
              <Nav.Link as={Link} to="/About" style={navLinkStyle}>About Us</Nav.Link>
            </Nav>
            <ProfileMenu />
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <div className="create-post-content">
        <h1 className="text-center mb-4">Add Vehicle</h1>

        <div className="add-vehicle-section">
          <h2>List Your Vehicle for Rent</h2>
          {status && (
            <Alert variant={status.type} className="mt-2">
              {status.text}{' '}
              {status.type === 'success' && (
                <Link to="/my-listings" className="fw-bold">
                  View My Listings &rarr;
                </Link>
              )}
            </Alert>
          )}
          <form onSubmit={submitImage} className="upload-form">
            <label>Vehicle Photo:</label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => setImage(e.target.files[0])}
            />
            <label>Description / Model Name:</label>
            <input
              type="text"
              placeholder="e.g. Swift Dzire VXi"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
            <label>Price per day (₹):</label>
            <input
              type="number"
              min="1"
              placeholder="e.g. 1500"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required
            />
            <label>RC Number:</label>
            <input
              type="text"
              placeholder="e.g. UP32AB1234"
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              required
            />
            <label>Vehicle Type:</label>
            <select value={vehicleType} onChange={(e) => setVehicleType(e.target.value)} required>
              <option value="car">Car</option>
              <option value="bike">Bike</option>
            </select>

            <label>Contact Number:</label>
            <input
              type="tel"
              placeholder="e.g. +91 9876543210"
              value={ownerPhone}
              onChange={(e) => setOwnerPhone(e.target.value)}
              required
            />

            <button type="submit" disabled={submitting}>
              {submitting
                ? uploadProgress !== null && uploadProgress < 100
                  ? `Uploading Image (${uploadProgress}%)...`
                  : 'Saving Vehicle...'
                : 'Add Vehicle'}
            </button>
          </form>
        </div>
      </div>
      <Footer />
    </div>
  );
}

export default CreatePost;
