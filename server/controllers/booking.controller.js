import crypto from "crypto";
import Razorpay from "razorpay";
import Booking from "../models/booking.model.js";
import User from "../models/user.model.js";
import VehicleModel from "../models/image.model.js";
import { errorHandler } from "../utils/error.js";

function getRazorpayCredentials() {
    const keyId = (process.env.RAZORPAY_KEY_ID || process.env.API_KEY || "").trim();
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || process.env.API_SECRET || "").trim();
    if (!keyId || !keySecret) {
        return null;
    }
    return {
        keyId,
        keySecret,
        client: new Razorpay({ key_id: keyId, key_secret: keySecret }),
    };
}

// Create a new booking
export const createBooking = async (req, res, next) => {
    try {
        const { userId, vehicleId, startDate, endDate, totalAmount } = req.body;
        if (req.user && req.user.id !== String(userId) && !req.user.isAdmin) {
            return next(errorHandler(403, "You can only create bookings for your own account"));
        }

        const bookingUser = await User.findById(userId);
        if (!bookingUser) {
            return next(errorHandler(404, "User not found"));
        }
        if (!bookingUser.isAdmin && !bookingUser.dlVerification?.verified) {
            return next(errorHandler(403, "Please verify your Driving License before booking a vehicle."));
        }

        const start = new Date(startDate);
        const end = new Date(endDate);
        if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
            return next(errorHandler(400, "Return date and time must be after pickup date and time"));
        }

        // Check if the vehicle is available for the requested dates
        const vehicle = await VehicleModel.findById(vehicleId);
        if (!vehicle) {
            return next(errorHandler(404, "Vehicle not found"));
        }

        if (vehicle.ownerId && String(vehicle.ownerId) === String(userId)) {
            return next(errorHandler(403, "You cannot book your own listed vehicle. Other users can rent this vehicle."));
        }

        if (!vehicle.isAvailable) {
            // Check if the vehicle will be available by the requested start timestamp
            if (vehicle.availableFrom && new Date(vehicle.availableFrom) > start) {
                return next(errorHandler(400, `Vehicle is not available until ${new Date(vehicle.availableFrom).toLocaleString('en-IN')}`));
            }
        }

        // Check if there are any overlapping bookings
        const overlappingBookings = await Booking.find({
            vehicleId,
            status: { $in: ['confirmed', 'ongoing'] },
            $or: [
                { startDate: { $lte: end }, endDate: { $gte: start } }
            ]
        });

        if (overlappingBookings.length > 0) {
            const latestEndDate = new Date(Math.max(...overlappingBookings.map(booking => new Date(booking.endDate))));
            return next(errorHandler(400, `Vehicle is already booked for this period. It will be available after ${latestEndDate.toLocaleString('en-IN')}`));
        }

        // Create the booking
        const newBooking = new Booking({
            userId,
            vehicleId,
            startDate,
            endDate,
            totalAmount,
            status: 'pending',
            ...(bookingUser.dlVerification?.verified
                ? {
                    dlVerification: {
                        verified: true,
                        licenseNumber: bookingUser.dlVerification.licenseNumber || '',
                        verdict: bookingUser.dlVerification.verdict || 'verified',
                        confidence: Number(bookingUser.dlVerification.confidence || 0),
                    },
                }
                : {}),
        });

        await newBooking.save();

        // Update vehicle availability
        vehicle.isAvailable = false;
        vehicle.availableFrom = new Date(endDate);
        await vehicle.save();

        res.status(201).json(newBooking);
    } catch (error) {
        next(error);
    }
};

// Get all bookings (for admin)
export const getAllBookings = async (req, res, next) => {
    try {
        const bookings = await Booking.find()
            .populate('userId', 'username email')
            .populate({
                path: 'vehicleId',
                select: 'description price detail image ownerId ownerName ownerEmail ownerPhone',
                populate: { path: 'ownerId', select: 'username email' },
            });
        
        res.status(200).json(bookings);
    } catch (error) {
        next(error);
    }
};

// Get bookings by user ID
export const getUserBookings = async (req, res, next) => {
    try {
        const userId = req.params.userId;
        if (req.user && req.user.id !== String(userId) && !req.user.isAdmin) {
            return next(errorHandler(403, "Forbidden: cannot view another user's bookings"));
        }
        const bookings = await Booking.find({ userId })
            .populate({
                path: 'vehicleId',
                select: 'description price detail image ownerId ownerName ownerEmail ownerPhone',
                populate: { path: 'ownerId', select: 'username email' },
            });
        
        res.status(200).json(bookings);
    } catch (error) {
        next(error);
    }
};

// Update booking status
export const updateBookingStatus = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        
        const booking = await Booking.findById(id);
        if (!booking) {
            return next(errorHandler(404, "Booking not found"));
        }

        if (req.user?.isAdmin !== true) {
            return next(errorHandler(403, "Forbidden: administrator access required"));
        }
        
        booking.status = status;
        
        // If the booking is completed, update the vehicle availability
        if (status === 'completed') {
            booking.returnDate = new Date();
            
            const vehicle = await VehicleModel.findById(booking.vehicleId);
            if (vehicle) {
                vehicle.isAvailable = true;
                vehicle.availableFrom = new Date();
                await vehicle.save();
            }
        }
        
        await booking.save();
        res.status(200).json(booking);
    } catch (error) {
        next(error);
    }
};

// Add feedback to a booking
export const addFeedback = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { rating, comment } = req.body;
        
        const booking = await Booking.findById(id);
        if (!booking) {
            return next(errorHandler(404, "Booking not found"));
        }
        if (req.user && req.user.id !== String(booking.userId) && !req.user.isAdmin) {
            return next(errorHandler(403, "Forbidden: cannot add feedback to another user's booking"));
        }
        
        booking.feedback = { rating, comment };
        await booking.save();
        
        res.status(200).json(booking);
    } catch (error) {
        next(error);
    }
};

// Cancel booking
export const cancelBooking = async (req, res, next) => {
    try {
        const { id } = req.params;
        
        const booking = await Booking.findById(id);
        if (!booking) {
            return next(errorHandler(404, "Booking not found"));
        }
        if (req.user && req.user.id !== String(booking.userId) && !req.user.isAdmin) {
            return next(errorHandler(403, "Forbidden: cannot cancel another user's booking"));
        }
        
        // Only allow cancellation if the booking is pending or confirmed
        if (booking.status !== 'pending' && booking.status !== 'confirmed') {
            return next(errorHandler(400, "Cannot cancel an ongoing or completed booking"));
        }
        
        booking.status = 'cancelled';
        await booking.save();
        
        // Make the vehicle available again
        const vehicle = await VehicleModel.findById(booking.vehicleId);
        if (vehicle) {
            vehicle.isAvailable = true;
            vehicle.availableFrom = new Date();
            await vehicle.save();
        }
        
        res.status(200).json(booking);
    } catch (error) {
        next(error);
    }
};

// Clear completed & cancelled booking history for a user
export const clearBookingHistory = async (req, res, next) => {
    try {
        const userId = req.params.userId;
        if (req.user && req.user.id !== String(userId) && !req.user.isAdmin) {
            return next(errorHandler(403, "Forbidden: cannot clear another user's booking history"));
        }

        const result = await Booking.deleteMany({
            userId,
            status: { $in: ['completed', 'cancelled'] },
        });

        res.status(200).json({
            success: true,
            deletedCount: result.deletedCount || 0,
            message:
                result.deletedCount > 0
                    ? `Cleared ${result.deletedCount} past booking(s) from your history.`
                    : 'No completed or cancelled bookings to clear.',
        });
    } catch (error) {
        next(error);
    }
};

// Delete a booking (admin only) and restore vehicle availability if no active booking remains
export const deleteBooking = async (req, res, next) => {
    try {
        if (!req.user?.isAdmin) {
            return next(errorHandler(403, "Forbidden: administrator access required"));
        }

        const booking = await Booking.findById(req.params.id)
            .populate('userId', 'username email')
            .populate('vehicleId', 'description detail');
        if (!booking) {
            return next(errorHandler(404, "Booking not found"));
        }

        const vehicleId = booking.vehicleId?._id || booking.vehicleId;
        await Booking.findByIdAndDelete(req.params.id);

        if (vehicleId) {
            const hasActiveBooking = await Booking.exists({
                vehicleId,
                status: { $in: ['pending', 'confirmed', 'ongoing'] },
            });
            if (!hasActiveBooking) {
                await VehicleModel.findByIdAndUpdate(vehicleId, {
                    isAvailable: true,
                    availableFrom: new Date(),
                });
            }
        }

        res.status(200).json({
            success: true,
            deletedBookingId: req.params.id,
            userEmail: booking.userId?.email || '',
            username: booking.userId?.username || 'User',
            vehicleName: booking.vehicleId?.description || 'Vehicle',
            reason: req.body?.reason || '',
            message: 'Booking deleted successfully.',
        });
    } catch (error) {
        next(error);
    }
};

// Save AI vehicle damage inspection (preTrip or postTrip) on a booking (admin only)
export const saveBookingInspection = async (req, res, next) => {
    try {
        if (!req.user?.isAdmin) {
            return next(errorHandler(403, "Forbidden: only administrators can analyze and record vehicle damage inspections"));
        }

        const { id } = req.params;
        const { stage, inspection } = req.body || {};
        if (stage !== 'preTrip' && stage !== 'postTrip') {
            return next(errorHandler(400, "Stage must be 'preTrip' or 'postTrip'"));
        }

        const booking = await Booking.findById(id);
        if (!booking) {
            return next(errorHandler(404, "Booking not found"));
        }

        if (!booking.damageInspection) {
            booking.damageInspection = {};
        }

        booking.damageInspection[stage] = {
            conditionScore: Number(inspection?.conditionScore || 0),
            overallSeverity: String(inspection?.overallSeverity || 'none'),
            verdict: String(inspection?.verdict || 'cleared'),
            summary: String(inspection?.summary || ''),
            damagesCount: Number(inspection?.damagesCount || 0),
            estimatedRepairInr: String(inspection?.estimatedRepairInr || '₹0'),
            checkedAt: new Date(),
        };

        await booking.save();
        res.status(200).json({
            success: true,
            booking,
        });
    } catch (error) {
        next(error);
    }
};

// Create Razorpay order for UPI checkout (test/live based on configured API_KEY)
export const createRazorpayOrder = async (req, res, next) => {
    try {
        const rzpConfig = getRazorpayCredentials();
        if (!rzpConfig) {
            return next(errorHandler(500, "Razorpay credentials (API_KEY / API_SECRET) are not configured on server."));
        }

        const booking = await Booking.findById(req.params.id)
            .populate('userId', 'username email')
            .populate('vehicleId', 'description');
        if (!booking) {
            return next(errorHandler(404, "Booking not found"));
        }

        const ownerId = String(booking.userId?._id || booking.userId);
        if (req.user && req.user.id !== ownerId && !req.user.isAdmin) {
            return next(errorHandler(403, "Forbidden: cannot initiate payment for another user's booking"));
        }

        if (booking.paymentStatus === 'completed' || booking.status === 'confirmed') {
            return next(errorHandler(400, "Booking payment is already completed"));
        }

        const amountPaise = Math.round(Number(booking.totalAmount || 0) * 100);
        if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
            return next(errorHandler(400, "Invalid booking amount for Razorpay order"));
        }

        const order = await rzpConfig.client.orders.create({
            amount: amountPaise,
            currency: 'INR',
            receipt: `bk_${String(booking._id).slice(-12)}_${Date.now().toString().slice(-6)}`,
            notes: {
                bookingId: String(booking._id),
                vehicle: booking.vehicleId?.description || 'Vehicle Rental',
            },
        });

        booking.razorpayOrderId = order.id;
        await booking.save();

        return res.status(200).json({
            orderId: order.id,
            amount: order.amount,
            currency: order.currency,
            keyId: rzpConfig.keyId,
            prefill: {
                name: booking.userId?.username || '',
                email: booking.userId?.email || '',
            },
        });
    } catch (error) {
        const message = error?.error?.description || error?.message || "Failed to initialize Razorpay order";
        return next(errorHandler(500, message));
    }
};

// Verify Razorpay payment signature and confirm booking
export const verifyRazorpayPayment = async (req, res, next) => {
    try {
        const rzpConfig = getRazorpayCredentials();
        if (!rzpConfig) {
            return next(errorHandler(500, "Razorpay credentials are not configured on server."));
        }

        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
            return next(errorHandler(400, "Incomplete Razorpay verification payload"));
        }

        const booking = await Booking.findById(req.params.id);
        if (!booking) {
            return next(errorHandler(404, "Booking not found"));
        }
        if (req.user && req.user.id !== String(booking.userId) && !req.user.isAdmin) {
            return next(errorHandler(403, "Forbidden: cannot verify payment for another user's booking"));
        }
        if (booking.razorpayOrderId && booking.razorpayOrderId !== razorpay_order_id) {
            return next(errorHandler(400, "Razorpay order mismatch for this booking"));
        }

        const expectedSignature = crypto
            .createHmac('sha256', rzpConfig.keySecret)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest('hex');

        const expectedBuf = Buffer.from(expectedSignature, 'utf8');
        const receivedBuf = Buffer.from(String(razorpay_signature), 'utf8');
        const isValid =
            expectedBuf.length === receivedBuf.length &&
            crypto.timingSafeEqual(expectedBuf, receivedBuf);

        if (!isValid) {
            return next(errorHandler(400, "Razorpay signature verification failed"));
        }

        booking.paymentStatus = 'completed';
        booking.status = 'confirmed';
        booking.razorpayOrderId = razorpay_order_id;
        booking.razorpayPaymentId = razorpay_payment_id;
        await booking.save();

        return res.status(200).json({
            success: true,
            booking,
        });
    } catch (error) {
        return next(error);
    }
};
