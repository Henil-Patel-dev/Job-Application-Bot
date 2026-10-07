require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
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
app.use(passport.initialize());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());
app.use('/uploads', express.static('uploads'));


mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB connected'))
  .catch(err => console.error(err));



const jobRoutes         = require('./routes/jobs');
const resumeRoutes      = require('./routes/resume');
const documentRoutes    = require('./routes/documents');
const applicationRoutes = require('./routes/applications');
const autoApplyRoutes   = require('./routes/autoApply');

app.use('/api/auth', authRoutes);
app.use('/api/jobs',         jobRoutes);
app.use('/api/resume',       resumeRoutes);
app.use('/api/documents',    documentRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/auto-apply',   autoApplyRoutes);

app.get('/api/protected', authMiddleware, (req, res) => {
  res.json({ message: 'Access granted', userId: req.user.id });
});

// Health check endpoint to keep Render awake 24/7
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'Server is awake', time: new Date() });
});

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
