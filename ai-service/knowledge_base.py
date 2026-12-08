from dataclasses import dataclass, field
from typing import Any, Dict


@dataclass
class Document:
    page_content: str
    metadata: Dict[str, Any] = field(default_factory=dict)

SYSTEM_DOCS = [
    Document(
        page_content=(
            "Home Page (route '/'): Public landing page showing Vehicle Rental System hero banner, "
            "services (Car Rentals, Bike Rentals, Easy Booking), 4-step How It Works guide "
            "(1. Sign Up, 2. Choose Vehicle, 3. Book & Pay, 4. Enjoy Ride), navbar links, and Footer. "
            "Logged-in users see 'Dashboard' and 'Browse Vehicles'; guests see 'Sign In', 'Sign Up', and 'Get Started'."
        ),
        metadata={"component": "Home", "route": "/"},
    ),
    Document(
        page_content=(
            "About Us Page (route '/About'): Explains Vehicle Rental System's story, mission, vision, "
            "stats (500+ Successful Rides, 50+ Cars & Bikes, 24/7 Customer Support, 100% Verified Vehicles), "
            "core values (Well-Maintained Fleet, Transparent Pricing, Instant Online Booking, Dedicated Support), "
            "and fleet preview for Four-Wheelers (cars) and Two-Wheelers (bikes)."
        ),
        metadata={"component": "AboutUs", "route": "/About"},
    ),
    Document(
        page_content=(
            "Contact Us Page (route '/Contact'): Provides support information — Email: utkarshsingh866@gmail.com, "
            "Phone: 7007928369, Address: Bhauti, Kanpur Nagar, India, 24/7 support for active bookings and roadside "
            "assistance — plus an EmailJS contact form (Name, Email, Message)."
        ),
        metadata={"component": "Contact", "route": "/Contact"},
    ),
    Document(
        page_content=(
            "Terms and Policies Page (route '/Terms'): Key rental rules: "
            "(1) Minimum age 18 with valid driver's license. "
            "(2) Reservations subject to availability; payment required at reservation or pickup. "
            "(3) Rental period calculated in 24-hour increments; late returns incur additional charges. "
            "(4) Cancellation Policy: Full refund if cancelled at least 48 hours before scheduled pickup. "
            "(5) Fuel Policy: Return with same fuel level or pay pre-purchased fuel rate. "
            "(6) Insurance & Damage: Optional insurance available; renter is responsible for reporting and covering "
            "vehicle damage/repair costs during rental period."
        ),
        metadata={"component": "Terms", "route": "/Terms"},
    ),
    Document(
        page_content=(
            "Authentication Pages: Sign In ('/sign-in', login_component.jsx) calls POST /api/auth/signin with email "
            "and password, stores user object (including _id, username, email, isAdmin) in localStorage('user'). "
            "Sign Up ('/sign-up', signup_component.jsx) calls POST /api/auth/signup with username, email, password. "
            "Protected routes (/createpost, /booking/:vehicleId, /payment, /my-bookings, /userDetails, /edit-profile) "
            "require PrivateRoute login; /admin requires AdminRoute (isAdmin=true); /vehicles is public."
        ),
        metadata={"component": "Auth", "route": "/sign-in"},
    ),
    Document(
        page_content=(
            "User Dashboard (route '/userDetails', UserDetails.jsx): Welcome banner, vehicle category selector "
            "(Car or Bike preview), quick links to Available Vehicles ('/vehicles'), Add Vehicle ('/createpost'), "
            "My Bookings ('/my-bookings'), Admin Dashboard ('/admin' for admins only), RC Details external lookup, Terms, and Contact."
        ),
        metadata={"component": "UserDetails", "route": "/userDetails"},
    ),
    Document(
        page_content=(
            "Customer Driving License KYC Page (route '/ai-inspection', AiInspectionStudio.jsx): "
            "Customers upload and verify their Driving License once; once verified status is OK, they can book any car or bike. "
            "If an unverified customer clicks 'Verify Driving License' on BookingForm, it redirects to '/ai-inspection' and returns them to booking after verification. "
            "Admins do not need a Driving License; vehicle damage inspections are performed by Admins in '/admin'."
        ),
        metadata={"component": "AiInspectionStudio", "route": "/ai-inspection"},
    ),
    Document(
        page_content=(
            "Available Vehicles Page (route '/vehicles', AvailableVehicles.jsx): Displays all cars and bikes "
            "from GET /getImage. Supports URL filter '?type=car' (Explore Cars), '?type=bike' (Explore Bikes), "
            "or '?type=all' / no query param (All Vehicles). Shows Available (green) vs Booked (red) badges, "
            "availableFrom date, price per day in INR, RC Number (detail), and 'Book Now' button -> '/booking/:vehicleId'."
        ),
        metadata={"component": "AvailableVehicles", "route": "/vehicles"},
    ),
    Document(
        page_content=(
            "Add Vehicle Page (route '/createpost', CreatePost.jsx): Dedicated protected form for logged-in users "
            "to upload and list a new car or bike for rent via POST /upload (image, description, price, RC detail, vehicleType)."
        ),
        metadata={"component": "CreatePost", "route": "/createpost"},
    ),
    Document(
        page_content=(
            "Booking Form Page (route '/booking/:vehicleId', BookingForm.jsx): Shows selected vehicle details and "
            "availability. User must manually pick startDate, startTime, endDate, and endTime (no default timestamps; "
            "return timestamp must be after pickup timestamp). Total days = "
            "ceil(|end - start| / 1 day), totalAmount = totalDays * price. Submitting calls POST /api/booking/create "
            "(checks overlapping confirmed/ongoing bookings, marks vehicle isAvailable=false until endDate) and "
            "navigates to '/payment' with { bookingId, totalAmount, vehicleDetails }."
        ),
        metadata={"component": "BookingForm", "route": "/booking/:vehicleId"},
    ),
    Document(
        page_content=(
            "Payment Page (route '/payment', Paymentg.jsx): Receives { bookingId, totalAmount, vehicleDetails } in "
            "router state. Supports payment options (Credit Card, PayPal, and UPI Payment). Completing payment calls "
            "PUT /api/booking/:id/status with { status: 'confirmed' } and lets user navigate to '/my-bookings' or '/vehicles'."
        ),
        metadata={"component": "Paymentg", "route": "/payment"},
    ),
    Document(
        page_content=(
            "My Bookings Page (route '/my-bookings', UserBookings.jsx): Fetches GET /api/booking/user/:userId. "
            "Displays booking status badges (pending, confirmed, ongoing, completed, cancelled), dates, and totalAmount. "
            "Users can cancel pending/confirmed bookings (PUT /api/booking/:id/cancel, which makes the vehicle available "
            "again) and submit 1-5 star ratings + feedback comments (PUT /api/booking/:id/feedback)."
        ),
        metadata={"component": "UserBookings", "route": "/my-bookings"},
    ),
    Document(
        page_content=(
            "Admin Dashboard (route '/admin', AdminDashboard.jsx): Intended for users with isAdmin=true. "
            "Includes Users (with customer DL KYC status & delete), Bookings (status filter, Vision inspection badges, delete), "
            "Vehicles (management & delete), Damage Inspection (AI single & pickup-vs-return damage analyzer attached to bookings), "
            "and AI Analytics (Prompt Guard logs & observability). Supports updating booking status via PUT /api/booking/:id/status "
            "(marking 'completed' sets returnDate and resets vehicle.isAvailable=true)."
        ),
        metadata={"component": "AdminDashboard", "route": "/admin"},
    ),
]
