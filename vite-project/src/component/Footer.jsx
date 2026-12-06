import { Container } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faFacebook, faTwitter, faInstagram } from '@fortawesome/free-brands-svg-icons';
import logo from './logo.png';
import './Footer.css';

function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <Container>
          <div className="site-footer-grid">
            {/* Brand Summary */}
            <div className="site-footer-brand">
              <Link to="/" className="site-footer-logo-row">
                <img src={logo} alt="Vehicle Rental System Logo" />
                <div className="site-footer-brand-name">
                  Vehicle <span>Rental</span> System
                </div>
              </Link>
              <p className="site-footer-tagline">
                Reliable cars and bikes for daily commutes, business trips, and weekend adventures at transparent prices.
              </p>
            </div>

            {/* Navigation Links */}
            <div className="site-footer-col">
              <h3 className="site-footer-heading">Quick Links</h3>
              <ul className="site-footer-links">
                <li><Link to="/">Home</Link></li>
                <li><Link to="/vehicles">Available Vehicles</Link></li>
                <li><Link to="/About">About Us</Link></li>
                <li><Link to="/Contact">Contact Us</Link></li>
                <li><Link to="/Terms">Terms &amp; Policy</Link></li>
              </ul>
            </div>

            {/* Contact Details */}
            <div className="site-footer-col">
              <h3 className="site-footer-heading">Contact Us</h3>
              <ul className="site-footer-contact-list">
                <li className="site-footer-contact-item">
                  <span className="site-footer-contact-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="2" y="4" width="20" height="16" rx="2" />
                      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                    </svg>
                  </span>
                  <a href="mailto:utkarshsingh866@gmail.com">utkarshsingh866@gmail.com</a>
                </li>
                <li className="site-footer-contact-item">
                  <span className="site-footer-contact-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                    </svg>
                  </span>
                  <a href="tel:7007928369">7007928369</a>
                </li>
                <li className="site-footer-contact-item">
                  <span className="site-footer-contact-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                  </span>
                  <span>Pune,Maharashtra India </span>
                </li>
              </ul>
            </div>

            {/* Social Media */}
            <div className="site-footer-col">
              <h3 className="site-footer-heading">Follow Us</h3>
              <ul className="site-footer-socials">
                <li>
                  <a
                    href="https://www.facebook.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="site-footer-social-link"
                    aria-label="Facebook"
                  >
                    <FontAwesomeIcon icon={faFacebook} />
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.twitter.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="site-footer-social-link"
                    aria-label="Twitter"
                  >
                    <FontAwesomeIcon icon={faTwitter} />
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.instagram.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="site-footer-social-link"
                    aria-label="Instagram"
                  >
                    <FontAwesomeIcon icon={faInstagram} />
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </Container>
      </div>

      <div className="site-footer-bottom">
        <Container>
          <div className="site-footer-bottom-inner">
            <p className="site-footer-copy">
              &copy; {new Date().getFullYear()} Vehicle Rental System. All rights reserved.
            </p>
            <div className="site-footer-bottom-links">
              <Link to="/Terms">Terms &amp; Policies</Link>
              <Link to="/Contact">Support</Link>
              <Link to="/vehicles">Browse Fleet</Link>
            </div>
          </div>
        </Container>
      </div>
    </footer>
  );
}

export default Footer;
