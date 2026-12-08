import express from 'express';
import fs from 'fs';
import mongoose from 'mongoose';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import postRoutes from './routes/post.route.js';
import authRoutes from './routes/auth.route.js';
import userRoutes from './routes/user.route.js';
import bookingRoutes from './routes/booking.route.js';
import Booking from './models/booking.model.js';
import User from './models/user.model.js';
import VehicleModel from './models/image.model.js';
import { uploadImageBufferToCloudinary } from './utils/cloudinary.js';
import { verifyAdmin, verifyToken } from './utils/verifyUser.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());

const imagesDir = path.join(__dirname, 'images');
const uploadsDir = path.join(__dirname, 'uploads');
const picturesDir = path.resolve(__dirname, '../vite-project/src/pictures');
const clientDistDir = path.resolve(__dirname, '../vite-project/dist');
const clientIndexPath = path.join(clientDistDir, 'index.html');
const hasClientBuild = fs.existsSync(clientIndexPath);

fs.mkdirSync(uploadsDir, { recursive: true });
fs.mkdirSync(picturesDir, { recursive: true });

app.set('trust proxy', 1);

const defaultAllowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];
const envAllowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const renderExternalUrl = process.env.RENDER_EXTERNAL_URL
  ? [process.env.RENDER_EXTERNAL_URL.trim()]
  : [];
const allowedOrigins = Array.from(
  new Set([...defaultAllowedOrigins, ...envAllowedOrigins, ...renderExternalUrl])
);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use(express.static(imagesDir));
app.use('/api/uploads', express.static(uploadsDir));
app.use('/src/pictures', express.static(picturesDir));
if (hasClientBuild) {
  app.use(express.static(clientDistDir));
}

const rawMongoUrl = (process.env.MONGO_URL || '').trim();
const mongoUrl = rawMongoUrl.replace(/^["']|["']$/g, '');

let lastDbError = mongoUrl ? null : 'Missing MONGO_URL environment variable.';
let activeConnectPromise = null;
let reconnectTimer = null;

const sanitizeDbError = (error) => {
  const raw = error?.message || String(error || 'Unknown database error');
  return raw.replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, 'mongodb$1://***@');
};

const isTlsError = (error) =>
  /tls|ssl|certificate|cert|handshake|self[- ]signed/i.test(error?.message || '');

const scheduleReconnect = () => {
  if (!mongoUrl || reconnectTimer || mongoose.connection.readyState === 1) {
    return;
  }
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    void connectToDatabase();
  }, 15000);
  reconnectTimer.unref?.();
};

const connectToDatabase = async () => {
  if (!mongoUrl) {
    console.error(
      'Missing MONGO_URL environment variable. Set MONGO_URL in server/.env or Render Environment.'
    );
    return false;
  }
  if (mongoose.connection.readyState === 1) {
    return true;
  }
  if (activeConnectPromise) {
    return activeConnectPromise;
  }

  activeConnectPromise = (async () => {
    try {
      await mongoose.connect(mongoUrl, {
        serverSelectionTimeoutMS: 10000,
      });
      lastDbError = null;
      console.log('Connected to database');
      return true;
    } catch (err) {
      if (isTlsError(err)) {
        try {
          await mongoose.connect(mongoUrl, {
            serverSelectionTimeoutMS: 10000,
            tls: true,
            tlsInsecure: true,
          });
          lastDbError = null;
          console.log('Connected to database (TLS fallback)');
          return true;
        } catch (fallbackErr) {
          lastDbError = sanitizeDbError(fallbackErr);
          console.error('MongoDB connection error:', fallbackErr);
        }
      } else {
        lastDbError = sanitizeDbError(err);
        console.error('MongoDB connection error:', err);
      }
      scheduleReconnect();
      return false;
    } finally {
      activeConnectPromise = null;
    }
  })();

  return activeConnectPromise;
};

mongoose.connection.on('connected', () => {
  lastDbError = null;
});

mongoose.connection.on('disconnected', () => {
  scheduleReconnect();
});

void connectToDatabase();

const ensureDatabaseReady = async (req, res, next) => {
  if (mongoose.connection.readyState === 1) {
    return next();
  }
  if (!mongoUrl) {
    return res.status(503).json({
      success: false,
      statusCode: 503,
      message: 'Database is not configured on the server (missing MONGO_URL).',
    });
  }

  const connected = await Promise.race([
    connectToDatabase(),
    new Promise((resolve) => setTimeout(() => resolve(false), 5000)),
  ]);

  if (connected && mongoose.connection.readyState === 1) {
    return next();
  }

  return res.status(503).json({
    success: false,
    statusCode: 503,
    message:
      'Database connection is unavailable. Check MONGO_URL and MongoDB Atlas IP access (0.0.0.0/0).',
  });
};
// Root landing / status route in dev API-only mode (when dist/index.html is absent)
app.get('/', (req, res, next) => {
  if (hasClientBuild) {
    return next();
  }
  const dbStatus = mongoose.connection.readyState === 1 ? 'connected' : 'connecting';
  if (req.accepts('html') && !req.accepts('json')) {
    return res.status(200).send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Vehicle Rental System API</title>
    <style>
      body { margin: 0; font-family: 'Segoe UI', system-ui, sans-serif; background: #fffaf7; color: #1f2937; display: flex; min-height: 100vh; align-items: center; justify-content: center; padding: 24px; }
      .card { max-width: 540px; width: 100%; background: #fff; border: 1px solid #ffd6c2; border-radius: 16px; padding: 28px 30px; box-shadow: 0 14px 34px rgba(255, 77, 0, 0.1); }
      .badge { display: inline-block; background: #fff3ed; color: #e03e00; border: 1px solid #ffd6c2; font-size: 12px; font-weight: 700; padding: 4px 12px; border-radius: 999px; margin-bottom: 12px; }
      h1 { margin: 0 0 8px; font-size: 24px; color: #1f2937; }
      p { margin: 0 0 16px; color: #5b6472; line-height: 1.5; }
      ul { margin: 0; padding-left: 18px; color: #374151; line-height: 1.8; }
      code { background: #fff3ed; color: #e03e00; padding: 2px 6px; border-radius: 5px; }
    </style>
  </head>
  <body>
    <div class="card">
      <span class="badge">Backend Running • DB: ${dbStatus}</span>
      <h1>Vehicle Rental System API</h1>
      <p>Express backend is running on port 5000. Open the frontend at <code>http://localhost:5173</code>.</p>
      <ul>
        <li><code>GET /health</code> — Server & database status</li>
        <li><code>GET /getImage</code> — Listed cars and bikes</li>
        <li><code>POST /api/auth/*</code> — Authentication endpoints</li>
        <li><code>/api/booking/*</code> — Booking endpoints</li>
        <li><code>/api/user/*</code> — User & profile endpoints</li>
      </ul>
    </div>
  </body>
</html>`);
  }

  return res.status(200).json({
    status: 'ok',
    service: 'vehicle-rental-backend',
    database: dbStatus,
  });
});

app.get('/health', (req, res) => {
  const isConnected = mongoose.connection.readyState === 1;
  res.status(200).json({
    status: 'ok',
    database: isConnected ? 'connected' : 'disconnected',
    readyState: mongoose.connection.readyState,
    mongoConfigured: Boolean(mongoUrl),
    lastDbError: isConnected ? null : lastDbError,
  });
});

app.use('/api/user', ensureDatabaseReady, userRoutes);
app.use('/api/post', ensureDatabaseReady, postRoutes);
app.use('/api/auth', ensureDatabaseReady, authRoutes);
app.use('/api/booking', ensureDatabaseReady, bookingRoutes);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype || !file.mimetype.startsWith('image/')) {
      const err = new Error('Please upload a valid image file.');
      err.statusCode = 400;
      cb(err);
      return;
    }
    cb(null, true);
  },
});

app.post('/upload', ensureDatabaseReady, verifyToken, upload.single('image'), async (req, res) => {
  try {
    const incomingUrl = String(req.body?.imageUrl || '').trim();
    if (incomingUrl && !/^https?:\/\//i.test(incomingUrl)) {
      return res.status(400).json({ success: false, message: 'Invalid image URL provided.' });
    }

    if (!req.file && !incomingUrl) {
      return res.status(400).json({ success: false, message: 'Vehicle image is required' });
    }

    const { description, price, detail, vehicleType, ownerPhone } = req.body;
    const cleanPhone = String(ownerPhone || '').trim();
    if (cleanPhone.replace(/\D/g, '').length < 10) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid mobile number (at least 10 digits) for renter contact.',
      });
    }

    const ownerUser = req.user?.id
      ? await User.findById(req.user.id).select('username email')
      : null;

    if (!ownerUser) {
      return res.status(404).json({
        success: false,
        message: 'Authenticated user account not found.',
      });
    }

    const storedImage = req.file
      ? await uploadImageBufferToCloudinary(req.file.buffer, 'vehicle-rental/vehicles')
      : incomingUrl;

    const result = await VehicleModel.create({
      image: storedImage,
      description,
      price,
      detail,
      vehicleType: vehicleType || 'car',
      ownerId: ownerUser._id,
      ownerName: ownerUser.username || '',
      ownerEmail: ownerUser.email || '',
      ownerPhone: cleanPhone,
    });
    return res.status(201).json(result);
  } catch (err) {
    console.error('Upload error:', err);
    const statusCode = err?.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      message: err?.message || 'Internal server error',
    });
  }
});

app.get('/getImage', ensureDatabaseReady, async (req, res) => {
  try {
    const data = await VehicleModel.find({}).populate('ownerId', 'username email');
    return res.status(200).json({ status: 'ok', data });
  } catch (error) {
    console.error('getImage error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

// Delete a vehicle by ID (admin only - cleans up associated bookings)
app.delete('/api/vehicle/:id', ensureDatabaseReady, verifyAdmin, async (req, res, next) => {
  try {
    const vehicle = await VehicleModel.findById(req.params.id).populate('ownerId', 'username email');
    if (!vehicle) {
      return res.status(404).json({ success: false, message: 'Vehicle not found' });
    }

    await Booking.deleteMany({ vehicleId: vehicle._id });
    await VehicleModel.findByIdAndDelete(req.params.id);

    return res.status(200).json({
      success: true,
      deletedVehicleId: req.params.id,
      vehicleName: vehicle.description || 'Vehicle',
      ownerEmail: vehicle.ownerEmail || vehicle.ownerId?.email || '',
      ownerName: vehicle.ownerName || vehicle.ownerId?.username || 'Vehicle Owner',
      reason: req.body?.reason || '',
      message: `Vehicle '${vehicle.description || req.params.id}' deleted successfully.`,
    });
  } catch (error) {
    return next(error);
  }
});

// Serve built React SPA routes in production before API 404 fallback
if (hasClientBuild) {
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return next();
    }
    if (
      req.path.startsWith('/api') ||
      req.path === '/upload' ||
      req.path === '/getImage' ||
      req.path === '/health'
    ) {
      return next();
    }
    return res.sendFile(clientIndexPath);
  });
}

// Clean 404 JSON handler for unknown API routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    statusCode: 404,
    message: `Route ${req.method} ${req.originalUrl} not found`,
  });
});

// Global error handler
app.use((err, req, res, next) => {
  if (err && err.code === 11000) {
    return res.status(400).json({
      success: false,
      statusCode: 400,
      message: 'An account with this username or email already exists',
    });
  }
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';
  return res.status(statusCode).json({
    success: false,
    statusCode,
    message,
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server started on port ${PORT}`);
});
