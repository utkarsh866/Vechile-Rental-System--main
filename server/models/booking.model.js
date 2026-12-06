import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    vehicleId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'photo', // This refers to the 'photo' collection which stores vehicle data
        required: true
    },
    startDate: {
        type: Date,
        required: true
    },
    endDate: {
        type: Date,
        required: true
    },
    status: {
        type: String,
        enum: ['pending', 'confirmed', 'ongoing', 'completed', 'cancelled'],
        default: 'pending'
    },
    totalAmount: {
        type: Number,
        required: true
    },
    paymentStatus: {
        type: String,
        enum: ['pending', 'completed'],
        default: 'pending'
    },
    razorpayOrderId: {
        type: String
    },
    razorpayPaymentId: {
        type: String
    },
    returnDate: {
        type: Date
    },
    feedback: {
        rating: {
            type: Number,
            min: 1,
            max: 5
        },
        comment: String
    },
    dlVerification: {
        verified: { type: Boolean, default: false },
        licenseNumber: String,
        verdict: String,
        confidence: Number
    },
    damageInspection: {
        preTrip: {
            conditionScore: Number,
            overallSeverity: String,
            verdict: String,
            summary: String,
            damagesCount: Number,
            estimatedRepairInr: String,
            checkedAt: Date
        },
        postTrip: {
            conditionScore: Number,
            overallSeverity: String,
            verdict: String,
            summary: String,
            damagesCount: Number,
            estimatedRepairInr: String,
            checkedAt: Date
        }
    }
}, { timestamps: true });

const Booking = mongoose.model('Booking', bookingSchema);

export default Booking;
