import { useRef, useState } from 'react';
import { Container, Navbar, Nav, Button } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import logo from './logo.png';
import Footer from './Footer';
import ProfileMenu from './ProfileMenu';
import { getStoredUser } from '../utils/authHeaders';
import './Contact.css';

const Contact = () => {
  const form = useRef();
  const [status, setStatus] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const currentUser = getStoredUser();
  const isLoggedIn = currentUser !== null;
  const isAdmin = currentUser?.isAdmin === true;

  const sendEmail = async (e) => {
    e.preventDefault();

    const formData = new FormData(form.current);
    const name = formData.get('user_name')?.trim();
    const email = formData.get('user_email')?.trim();
    const message = formData.get('message')?.trim();

    if (!name || !email || !message) {
      setStatus({ type: 'error', text: 'Please fill in all fields.' });
      return;
    }

    setIsSending(true);
    setStatus(null);

    try {
      const { default: emailjs } = await import('@emailjs/browser');
      await emailjs.sendForm('service_t1qg5kb', 'template_i394apx', form.current, {
        publicKey: 'ZykJYTEr-15OxCQOd',
      });
      setStatus({ type: 'success', text: 'Message sent successfully! We will get back to you soon.' });
      form.current.reset();
    } catch (error) {
      console.error('FAILED...', error?.text || error);
      setStatus({ type: 'error', text: 'Unable to send message right now. Please try again.' });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="contact-page">
      <Navbar className="contact-navbar" expand="lg">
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
          <Navbar.Toggle aria-controls="contact-navbar-nav" />
          <Navbar.Collapse id="contact-navbar-nav">
            <Nav className="me-auto">
              <Nav.Link as={Link} to="/" className="contact-nav-link">Home</Nav.Link>
              <Nav.Link as={Link} to="/About" className="contact-nav-link">About Us</Nav.Link>
              <Nav.Link as={Link} to="/Contact" className="contact-nav-link active">Contact</Nav.Link>
              <Nav.Link as={Link} to="/Terms" className="contact-nav-link">Terms</Nav.Link>
            </Nav>
            <div className="contact-nav-actions">
              {isLoggedIn ? (
                <>
                  <Link to="/userDetails" className="btn contact-btn-outline">
                    {isAdmin ? 'User Dashboard' : 'Dashboard'}
                  </Link>
                  {isAdmin && (
                    <Link to="/admin" className="btn contact-btn-primary">
                      Admin Dashboard
                    </Link>
                  )}
                  <ProfileMenu />
                </>
              ) : (
                <>
                  <Link to="/sign-in" className="btn contact-btn-outline">
                    Sign In
                  </Link>
                  <Link to="/sign-up" className="btn contact-btn-primary">
                    Sign Up
                  </Link>
                </>
              )}
            </div>
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <div className="contact-bg-section">
        <section className="contact-hero">
          <Container>
            <span className="contact-badge">Get In Touch</span>
            <h1 className="contact-hero-title">Contact Us</h1>
            <p className="contact-hero-subtitle">
              Have a question about bookings, vehicles, or pricing? Reach out directly or send us a message below.
            </p>
          </Container>
        </section>

        <section className="contact-main-section">
          <Container>
            <div className="contact-card-wrapper">
              <div className="contact-info-panel">
                <div>
                  <h2>Contact Information</h2>
                  <p className="contact-info-lead">
                    We are here to help with vehicle availability, trip extensions, and support requests.
                  </p>

                  <div className="contact-info-list">
                    <div className="contact-info-item">
                      <div className="contact-info-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="2" y="4" width="20" height="16" rx="2" />
                          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                        </svg>
                      </div>
                      <div>
                        <div className="contact-info-label">Email</div>
                        <div className="contact-info-value">
                          <a href="mailto:utkarshsingh866@gmail.com">utkarshsingh866@gmail.com</a>
                        </div>
                      </div>
                    </div>

                    <div className="contact-info-item">
                      <div className="contact-info-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                        </svg>
                      </div>
                      <div>
                        <div className="contact-info-label">Phone</div>
                        <div className="contact-info-value">
                          <a href="tel:7007928369">7007928369</a>
                        </div>
                      </div>
                    </div>

                    <div className="contact-info-item">
                      <div className="contact-info-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                          <circle cx="12" cy="10" r="3" />
                        </svg>
                      </div>
                      <div>
                        <div className="contact-info-label">Address</div>
                        <div className="contact-info-value">Bhauti, Kanpur Nagar, India</div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="contact-hours-note">
                  Support available 24/7 for active bookings and roadside assistance.
                </div>
              </div>

              <div className="contact-form-panel">
                <h2>Send a Message</h2>
                <p className="contact-form-lead">
                  Fill out the form below and we will get back to you shortly.
                </p>

                <form ref={form} onSubmit={sendEmail} className="contact-form" noValidate>
                  <div className="contact-field">
                    <label htmlFor="contact-name">Name</label>
                    <input
                      id="contact-name"
                      type="text"
                      className="form-control"
                      name="user_name"
                      placeholder="Your full name"
                      required
                    />
                  </div>

                  <div className="contact-field">
                    <label htmlFor="contact-email">Email</label>
                    <input
                      id="contact-email"
                      type="email"
                      className="form-control"
                      name="user_email"
                      placeholder="you@example.com"
                      required
                    />
                  </div>

                  <div className="contact-field">
                    <label htmlFor="contact-message">Message</label>
                    <textarea
                      id="contact-message"
                      className="form-control"
                      name="message"
                      rows="4"
                      placeholder="How can we help you?"
                      required
                    />
                  </div>

                  {status && (
                    <div className={`contact-status ${status.type}`} role="alert">
                      {status.text}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="contact-submit-btn"
                    disabled={isSending}
                  >
                    {isSending ? 'Sending...' : 'Send Message'}
                  </button>
                </form>
              </div>
            </div>
          </Container>
        </section>
      </div>

      <Footer />
    </div>
  );
};

export default Contact;
