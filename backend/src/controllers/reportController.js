const fs = require('fs');
const mongoose = require('mongoose');
const Report = require('../models/Report');
const { detectHazard, HAZARDS } = require('../services/aiService');
const { departmentFor } = require('../services/routingService');
const { notify, hazardLabel } = require('../utils/notify');

const SEVERITIES = ['low', 'medium', 'high'];
const ROAD_TYPES = ['highway', 'inner_city'];

const removeFile = (p) => p && fs.unlink(p, () => {});

// Base URL the phone uses to load the uploaded photo.
const publicBase = (req) =>
  (process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');

// The app already ran /ai/detect before submitting, so it can send the result and
// we skip a second (slow) inference. Otherwise the backend asks the AI service itself.
const detectionFromClient = (body) => {
  const confidence = Number.parseFloat(body.confidence);
  if (!HAZARDS.includes(body.hazardType) || !Number.isFinite(confidence)) return null;
  return {
    detected: confidence > 0,
    hazardType: body.hazardType,
    confidence,
    severity: SEVERITIES.includes(body.severity) ? body.severity : null,
  };
};

const severityFor = (detection) =>
  detection.severity || (detection.confidence >= 0.8 ? 'high' : detection.confidence >= 0.5 ? 'medium' : 'low');

// POST /reports   (multipart/form-data: image, latitude, longitude, capturedAt?, clientId?, description?, roadType?, hazardType?, confidence?, severity?)
exports.createReport = async (req, res, next) => {
  const file = req.file;
  try {
    if (!file) return res.status(400).json({ message: 'image is required (form field name: image)' });

    const latitude = parseFloat(req.body.latitude);
    const longitude = parseFloat(req.body.longitude);
    if (Number.isNaN(latitude) || Number.isNaN(longitude) ||
        latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      removeFile(file.path);
      return res.status(400).json({ message: 'valid latitude and longitude are required' });
    }

    const { clientId, description, roadType } = req.body;
    if (roadType && !ROAD_TYPES.includes(roadType)) {
      removeFile(file.path);
      return res.status(400).json({ message: `roadType must be one of: ${ROAD_TYPES.join(', ')}` });
    }

    // Offline retry safety: same clientId -> return the report we already saved
    if (clientId) {
      const existing = await Report.findOne({ userId: req.user._id, clientId });
      if (existing) {
        removeFile(file.path);
        return res.status(200).json({ message: 'Report already submitted', duplicate: true, report: existing });
      }
    }

    // 1) hazard type + confidence
    const detection = detectionFromClient(req.body) || (await detectHazard(file.path, file.mimetype));
    const minConf = Number(process.env.MIN_CONFIDENCE) || 0.25;
    if (!detection.detected || !HAZARDS.includes(detection.hazardType) || detection.confidence < minConf) {
      removeFile(file.path);
      return res.status(422).json({
        message: 'No civic hazard detected in this photo. Please take a clearer photo of the hazard.',
        confidence: detection.confidence || 0,
      });
    }

    // 2) save as Pending
    const capturedAt = req.body.capturedAt ? new Date(req.body.capturedAt) : new Date();
    const captured = Number.isNaN(capturedAt.getTime()) ? new Date() : capturedAt;

    const report = await Report.create({
      userId: req.user._id,
      clientId,
      description,
      roadType: roadType || undefined,
      imageUrl: `${publicBase(req)}/uploads/${file.filename}`,
      location: { type: 'Point', coordinates: [longitude, latitude] },
      capturedAt: captured,
      hazardType: detection.hazardType,
      confidence: detection.confidence,
      severity: severityFor(detection),
      assignedDepartment: departmentFor(detection.hazardType, roadType),
      status: 'Pending',
      history: [{ status: 'pending', at: captured }],
    });

    notify(req.user._id, {
      type: 'report',
      title: 'Report submitted',
      body: `${hazardLabel(detection.hazardType)} report received — Pending with ${report.assignedDepartment}.`,
      reportId: report._id,
    });

    res.status(201).json({ message: 'Report submitted', duplicate: false, report });
  } catch (err) {
    removeFile(file && file.path);
    next(err);
  }
};

// GET /reports/my?status=Pending&page=1&limit=20
exports.getMyReports = async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 100);
    const filter = { userId: req.user._id };
    if (req.query.status) filter.status = req.query.status;

    const [reports, total] = await Promise.all([
      Report.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Report.countDocuments(filter),
    ]);
    res.json({ page, limit, total, reports });
  } catch (err) {
    next(err);
  }
};

// PATCH /reports/:id/status  { status: "In Progress" | "Resolved" }
// Pending -> In Progress -> Resolved, recorded in the report timeline.
const NEXT_STATUS = { Pending: 'In Progress', 'In Progress': 'Resolved' };
const HISTORY_STATUS = { 'In Progress': 'in_progress', Resolved: 'resolved' };

exports.updateReportStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['In Progress', 'Resolved'].includes(status)) {
      return res.status(400).json({ message: 'status must be "In Progress" or "Resolved"' });
    }
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid report id' });
    }

    const report = await Report.findById(req.params.id);
    if (!report) return res.status(404).json({ message: 'Report not found' });

    // Demo rule: a citizen can advance their own report. In production a department
    // officer account would be the one allowed to do this.
    if (String(report.userId) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only update your own reports' });
    }
    if (report.status === status) {
      return res.json({ message: `Report is already ${status}`, report });
    }
    if (NEXT_STATUS[report.status] !== status) {
      return res.status(400).json({ message: `A ${report.status} report cannot move to ${status}` });
    }

    report.status = status;
    report.history.push({ status: HISTORY_STATUS[status], at: new Date() });
    await report.save();

    notify(req.user._id, {
      type: 'status',
      title: status === 'In Progress' ? 'Report in progress' : 'Report resolved',
      body: status === 'In Progress'
        ? `Your ${hazardLabel(report.hazardType).toLowerCase()} report is now In Progress with ${report.assignedDepartment}.`
        : `Your ${hazardLabel(report.hazardType).toLowerCase()} report is resolved.`,
      reportId: report._id,
    });

    res.json({ message: `Report moved to ${status}`, report });
  } catch (err) {
    next(err);
  }
};

// GET /reports/:id
exports.getReportById = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid report id' });
    }
    const report = await Report.findById(req.params.id).populate('userId', 'name');
    if (!report) return res.status(404).json({ message: 'Report not found' });
    res.json({ report });
  } catch (err) {
    next(err);
  }
};
