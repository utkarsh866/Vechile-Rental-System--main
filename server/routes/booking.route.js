import express from "express";
import { 
    createBooking, 
    getAllBookings, 
    getUserBookings, 
    updateBookingStatus, 
    addFeedback,
    cancelBooking,
    clearBookingHistory,
    deleteBooking,
    saveBookingInspection,
    createRazorpayOrder,
    verifyRazorpayPayment
} from "../controllers/booking.controller.js";
import { verifyAdmin, verifyToken } from "../utils/verifyUser.js";

const router = express.Router();

// Create a new booking
router.post('/create', verifyToken, createBooking);

// Get all bookings (admin route)
router.get('/all', verifyAdmin, getAllBookings);

// Get bookings by user ID
router.get('/user/:userId', verifyToken, getUserBookings);

// Update booking status (admin only; payment confirmation goes through /verify-payment)
router.put('/:id/status', verifyAdmin, updateBookingStatus);

// Add feedback to a booking
router.put('/:id/feedback', verifyToken, addFeedback);

// Cancel booking
router.put('/:id/cancel', verifyToken, cancelBooking);

// Clear completed & cancelled booking history for a user
router.delete('/user/:userId/history', verifyToken, clearBookingHistory);

// Attach AI vehicle damage inspection to booking (admin only)
router.put('/:id/inspection', verifyAdmin, saveBookingInspection);

// Razorpay UPI order creation & signature verification
router.post('/:id/create-order', verifyToken, createRazorpayOrder);
router.post('/:id/verify-payment', verifyToken, verifyRazorpayPayment);

// Delete a booking by ID (admin route)
router.delete('/:id', verifyAdmin, deleteBooking);

export default router;
