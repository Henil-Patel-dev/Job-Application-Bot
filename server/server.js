require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const { rateLimit } = require('express-rate-limit');
const cloudinary = require('cloudinary').v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});
const authRoutes = require('./routes/auth');
const authMiddleware = require('./middleware/auth');
const passport = require('./config/passport');

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(compression());
app.use(passport.initialize());
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'http://localhost:5173',
  'http://127.0.0.1:5173'
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(null, false);
  },
  credentials: true
}));
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static('uploads', { maxAge: '1d' }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts, please try again later.' }
});
app.use('/api', apiLimiter);

mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 })
  .then(() => console.log('MongoDB connected'))
  .catch(err => {
    console.error('MongoDB connection error:', err.message);
    process.exit(1);
  });



const jobRoutes         = require('./routes/jobs');
const resumeRoutes      = require('./routes/resume');
const documentRoutes    = require('./routes/documents');
const applicationRoutes = require('./routes/applications');
const autoApplyRoutes   = require('./routes/autoApply');
const hubRoutes         = require('./routes/hub');

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/jobs',         jobRoutes);
app.use('/api/resume',       resumeRoutes);
app.use('/api/documents',    documentRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/auto-apply',   autoApplyRoutes);
app.use('/api',              hubRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    status: dbReady ? 'ok' : 'degraded',
    db: dbReady ? 'connected' : 'disconnected',
    time: new Date()
  });
});

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
