const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const reportRoutes = require('./routes/reportRoutes');
const adminRoutes = require('./routes/adminRoutes');
const aiRoutes = require('./routes/aiRoutes');
const passwordPageRoutes = require('./routes/passwordPageRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const errorHandler = require('./middleware/errorHandler');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: false })); // the emailed password form
app.use(morgan('dev'));

// uploaded photos are served from /uploads/<filename>
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

app.use('/', passwordPageRoutes); // GET/POST /reset-password (email link)

app.get('/', (req, res) => res.json({ message: 'CIVIS API is running' }));
app.get('/health', (req, res) =>
  res.json({
    status: 'ok',
    aiMock: process.env.AI_MOCK === 'true',
    email: require('./utils/mailer').mailStatus(),
  })
);

app.use('/auth', authRoutes);
app.use('/users', userRoutes);
app.use('/reports', reportRoutes);
app.use('/admin', adminRoutes);
app.use('/ai', aiRoutes);
app.use('/notifications', notificationRoutes);

app.use((req, res) => res.status(404).json({ message: 'Route not found' }));
app.use(errorHandler);

module.exports = app;
