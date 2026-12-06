import mongoose from "mongoose";

const VehicleSchema = new mongoose.Schema({
    image: String,
    description: String,
    price: Number,
    detail: String,
    vehicleType: {
        type: String,
        enum: ['car', 'bike'],
        default: 'car'
    },
    isAvailable: {
        type: Boolean,
        default: true
    },
    availableFrom: {
        type: Date,
        default: Date.now
    },
    features: {
        type: [String],
        default: []
    },
    ownerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    ownerName: {
        type: String,
        trim: true,
        default: ''
    },
    ownerEmail: {
        type: String,
        trim: true,
        default: ''
    },
    ownerPhone: {
        type: String,
        trim: true,
        default: ''
    }
}, {timestamps: true})

const VehicleModel = mongoose.model("photo", VehicleSchema)
export default VehicleModel