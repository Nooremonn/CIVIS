const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const Report = require('../models/Report');
const User = require('../models/User');
const { HAZARDS } = require('../services/aiService');
const { DEPARTMENTS } = require('../services/routingService');
const { notify } = require('../utils/notify');

const HAZARD_LABEL = {
  pothole: 'Pothole', crack: 'Road crack', manhole_hazard: 'Open manhole',
  streetlight_broken: 'Broken streetlight',
};

// POST /admin/login  { email, password }
exports.login = async (req, res) => {
  const { email, password } = req.body || {};
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@civis.pk';
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
  if (!email || !password || email.toLowerCase() !== adminEmail.toLowerCase() || password !== adminPassword) {
    return res.status(401).json({ message: 'Invalid admin credentials' });
  }
  // make sure an admin user row exists for audit purposes
  await User.findOneAndUpdate(
    { email: adminEmail.toLowerCase() },
    { name: 'City Administrator', email: adminEmail.toLowerCase(), password: adminPassword, role: 'admin', isVerified: true },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).catch(() => {});
  const token = jwt.sign(
    { role: 'admin', name: 'City Administrator', email: adminEmail.toLowerCase() },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
  res.json({ token, user: { name: 'City Administrator', email: adminEmail.toLowerCase(), role: 'admin' } });
};

// GET /admin/reports?status=&hazard=&department=&page=&limit=
exports.listReports = async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 200, 1), 500);
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.hazard) filter.hazardType = req.query.hazard;
    if (req.query.department) filter.assignedDepartment = req.query.department;

    const [reports, total] = await Promise.all([
      Report.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('userId', 'name email'),
      Report.countDocuments(filter),
    ]);
    res.json({ page, limit, total, reports });
  } catch (err) { next(err); }
};

// PATCH /admin/reports/:id/status  { status }
exports.updateStatus = async (req, res, next) => {
  try {
    const { status } = req.body || {};
    if (!['Pending', 'In Progress', 'Resolved'].includes(status)) {
      return res.status(400).json({ message: 'status must be Pending, In Progress or Resolved' });
    }
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid report id' });
    }
    const report = await Report.findById(req.params.id);
    if (!report) return res.status(404).json({ message: 'Report not found' });

    report.status = status;
    const historyStatus = status === 'In Progress' ? 'in_progress' : status === 'Resolved' ? 'resolved' : 'pending';
    const last = report.history && report.history.length ? report.history[report.history.length - 1] : null;
    if (!last || last.status !== historyStatus) {
      report.history.push({ status: historyStatus, at: new Date() });
    }
    await report.save();

    notify(report.userId, {
      type: 'status',
      title: status === 'Resolved' ? 'Report resolved' : status === 'In Progress' ? 'Report in progress' : 'Report pending',
      body: status === 'Resolved'
        ? `Your ${(HAZARD_LABEL[report.hazardType] || 'hazard').toLowerCase()} report is resolved.`
        : `Your ${(HAZARD_LABEL[report.hazardType] || 'hazard').toLowerCase()} report is now ${status}.`,
      reportId: report._id,
    });

    res.json({ message: 'Status updated', report });
  } catch (err) { next(err); }
};

// GET /admin/stats
exports.stats = async (req, res, next) => {
  try {
    const all = await Report.find({}).lean();
    const byStatus = { Pending: 0, 'In Progress': 0, Resolved: 0 };
    const byHazard = {};
    const byDept = {};
    all.forEach((r) => {
      byStatus[r.status] = (byStatus[r.status] || 0) + 1;
      byHazard[r.hazardType] = (byHazard[r.hazardType] || 0) + 1;
      byDept[r.assignedDepartment] = (byDept[r.assignedDepartment] || 0) + 1;
    });
    res.json({ total: all.length, byStatus, byHazard, byDept, departments: DEPARTMENTS });
  } catch (err) { next(err); }
};
