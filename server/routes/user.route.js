import express from "express";
import fs from "fs";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import Booking from "../models/booking.model.js";
import VehicleModel from "../models/image.model.js";
import User from "../models/user.model.js";
import { errorHandler } from "../utils/error.js";
import { verifyAdmin, verifyToken } from "../utils/verifyUser.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const router = express.Router();

const profileUploadDir = path.resolve(__dirname, "../uploads/profiles");
fs.mkdirSync(profileUploadDir, { recursive: true });

const profileStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, profileUploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || ".png";
    cb(null, `avatar_${req.params.id}_${Date.now()}${ext}`);
  },
});

const uploadAvatar = multer({
  storage: profileStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
});

router.get("/test", (req, res) => {
  res.json({ message: "API is working" });
});

// Get all users (for admin dashboard)
router.get("/all", verifyAdmin, async (req, res, next) => {
  try {
    const users = await User.find({}, { password: 0 });
    res.status(200).json(users);
  } catch (error) {
    next(error);
  }
});

// Update user profile (username and/or profile image)
router.put("/update/:id", verifyToken, uploadAvatar.single("profileImage"), async (req, res, next) => {
  try {
    if (req.user.id !== req.params.id && !req.user.isAdmin) {
      return next(errorHandler(403, "You can only update your own profile"));
    }
    const user = await User.findById(req.params.id);
    if (!user) {
      return next(errorHandler(404, "User not found"));
    }

    const nextUsername = req.body.username?.trim();
    if (nextUsername !== undefined) {
      if (!nextUsername) {
        return next(errorHandler(400, "Username cannot be empty"));
      }
      if (nextUsername !== user.username) {
        const duplicate = await User.findOne({ username: nextUsername, _id: { $ne: user._id } });
        if (duplicate) {
          return next(errorHandler(400, "Username is already taken"));
        }
        user.username = nextUsername;
      }
    }

    const incomingProfileUrl = String(req.body.profilePicture || "").trim();
    if (req.file) {
      user.profilePicture = `/api/uploads/profiles/${req.file.filename}`;
    } else if (incomingProfileUrl) {
      if (!/^https?:\/\//i.test(incomingProfileUrl)) {
        return next(errorHandler(400, "Invalid profile image URL"));
      }
      user.profilePicture = incomingProfileUrl;
    } else if (req.body.removePhoto === "true" || req.body.removePhoto === true) {
      user.profilePicture =
        "https://cdn.pixabay.com/photo/2015/10/05/22/37/blank-profile-picture-973460_960_720.png";
    }

    await user.save();
    const { password, ...rest } = user._doc;
    res.status(200).json({
      ...rest,
      isAdmin: user.isAdmin || false,
    });
  } catch (error) {
    next(error);
  }
});

// Save AI Driving License KYC verification status on user profile
router.put("/:id/dl-verification", verifyToken, async (req, res, next) => {
  try {
    if (req.user.id !== req.params.id && !req.user.isAdmin) {
      return next(errorHandler(403, "Forbidden: you can only update your own DL verification"));
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return next(errorHandler(404, "User not found"));
    }
    if (user.isAdmin) {
      return next(errorHandler(400, "Administrators do not require driving license verification"));
    }

    const payload = req.body || {};
    user.dlVerification = {
      verified: Boolean(payload.verified),
      licenseNumber: payload.licenseNumber || "",
      holderName: payload.holderName || "",
      expiryDate: payload.expiryDate || "",
      vehicleClasses: Array.isArray(payload.vehicleClasses) ? payload.vehicleClasses : [],
      confidence: Number(payload.confidence || 0),
      verdict: payload.verdict || "needs_review",
      summary: payload.summary || "",
      verifiedAt: new Date(),
    };

    await user.save();
    return res.status(200).json({
      success: true,
      dlVerification: user.dlVerification,
    });
  } catch (error) {
    return next(error);
  }
});

// Delete user by ID (admin only - removes user's bookings & frees booked vehicles)
router.delete("/:id", verifyAdmin, async (req, res, next) => {
  try {
    if (String(req.user.id) === String(req.params.id)) {
      return next(errorHandler(400, "You cannot delete your own active admin account"));
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return next(errorHandler(404, "User not found"));
    }

    const activeBookings = await Booking.find({
      userId: user._id,
      status: { $in: ["pending", "confirmed", "ongoing"] },
    });
    const impactedVehicleIds = [
      ...new Set(activeBookings.map((b) => String(b.vehicleId)).filter(Boolean)),
    ];

    await Booking.deleteMany({ userId: user._id });

    for (const vehicleId of impactedVehicleIds) {
      const stillBooked = await Booking.exists({
        vehicleId,
        status: { $in: ["pending", "confirmed", "ongoing"] },
      });
      if (!stillBooked) {
        await VehicleModel.findByIdAndUpdate(vehicleId, {
          isAvailable: true,
          availableFrom: new Date(),
        });
      }
    }

    await User.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      deletedUser: {
        id: user._id,
        username: user.username,
        email: user.email,
      },
      reason: req.body?.reason || "",
      message: `User '${user.username}' deleted successfully.`,
    });
  } catch (error) {
    next(error);
  }
});

// Get user by ID
router.get("/:id", verifyToken, async (req, res, next) => {
  try {
    if (req.user.id !== req.params.id && !req.user.isAdmin) {
      return next(errorHandler(403, "Forbidden"));
    }
    const user = await User.findById(req.params.id, { password: 0 });
    if (!user) {
      return next(errorHandler(404, "User not found"));
    }
    res.status(200).json(user);
  } catch (error) {
    next(error);
  }
});

export default router;
