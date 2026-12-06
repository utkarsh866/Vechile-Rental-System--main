import "../node_modules/bootstrap/dist/css/bootstrap.min.css";
import "./App.css";
import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { BrowserRouter as Router, Routes, Route, useLocation } from "react-router-dom";
import PrivateRoute from "./component/PrivateRoute";
import AdminRoute from "./component/AdminRoute";
import { Preloader } from "./component/Preloader";

const Home = lazy(() => import("./component/Home"));
const Login = lazy(() => import("./component/login_component"));
const SignUp = lazy(() => import("./component/signup_component"));
const ResetPassword = lazy(() => import("./component/ResetPassword"));
const UserDetails = lazy(() => import("./component/UserDetails"));
const Contact = lazy(() => import("./component/Contact"));
const Terms = lazy(() => import("./component/Terms"));
const CreatePost = lazy(() => import("./component/CreatePost"));
const AvailableVehicles = lazy(() => import("./component/AvailableVehicles"));
const Paymentg = lazy(() => import("./component/Paymentg"));
const AboutUs = lazy(() => import("./component/AboutUs"));
const AdminDashboard = lazy(() => import("./component/AdminDashboard"));
const BookingForm = lazy(() => import("./component/BookingForm"));
const UserBookings = lazy(() => import("./component/UserBookings"));
const MyListings = lazy(() => import("./component/MyListings"));
const EditProfile = lazy(() => import("./component/EditProfile"));
const AiInspectionStudio = lazy(() => import("./component/AiInspectionStudio"));
const ChatbotWidget = lazy(() => import("./component/ChatbotWidget"));

function AppRoutes() {
  const location = useLocation();
  const [appLoaded, setAppLoaded] = useState(false);
  const [routeLoading, setRouteLoading] = useState(false);
  const isFirstRender = useRef(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setAppLoaded(true);
    }, 700);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    setRouteLoading(true);
    const timer = setTimeout(() => {
      setRouteLoading(false);
    }, 350);
    return () => clearTimeout(timer);
  }, [location.pathname]);

  if (!appLoaded) {
    return <Preloader />;
  }

  return (
    <div className="App">
      {routeLoading && <Preloader />}
      <Suspense fallback={<Preloader />}>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<Home />} />
          <Route path="/sign-in" element={<Login />} />
          <Route path="/sign-up" element={<SignUp />} />
          <Route path="/forgot-password" element={<ResetPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/About" element={<AboutUs />} />
          <Route path="/Contact" element={<Contact />} />
          <Route path="/Terms" element={<Terms />} />
          <Route path="/vehicles" element={<AvailableVehicles />} />

          {/* Protected Routes */}
          <Route element={<PrivateRoute />}>
            <Route path="/createpost" element={<CreatePost />} />
            <Route path="/payment" element={<Paymentg />} />
            <Route path="/userDetails" element={<UserDetails />} />
            <Route path="/booking/:vehicleId" element={<BookingForm />} />
            <Route path="/my-bookings" element={<UserBookings />} />
            <Route path="/my-listings" element={<MyListings />} />
            <Route path="/edit-profile" element={<EditProfile />} />
            <Route path="/ai-inspection" element={<AiInspectionStudio />} />
          </Route>

          {/* Admin-Only Routes */}
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<AdminDashboard />} />
          </Route>
        </Routes>
        <ChatbotWidget />
      </Suspense>
    </div>
  );
}

function App() {
  return (
    <Router>
      <AppRoutes />
    </Router>
  );
}

export default App;
