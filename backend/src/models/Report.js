const mongoose = require('mongoose');
const { DEPARTMENTS } = require('../services/routingService');

const reportSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    clientId: { type: String }, // unique ID created by the app (offline retry safety)

    imageUrl: { type: String, required: true },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true }, // [longitude, latitude]
    },
    capturedAt: { type: Date, default: Date.now },
    description: { type: String, trim: true },

    // --- result from the AI service (same vocabulary as the app) ---
    hazardType: {
      type: String,
      enum: ['pothole', 'crack', 'manhole_hazard', 'streetlight_broken'],
      required: true,
    },
    confidence: { type: Number, required: true },
    severity: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },

    // --- workflow ---
    roadType: { type: String, enum: ['highway', 'inner_city'] },
    status: { type: String, enum: ['Pending', 'In Progress', 'Resolved'], default: 'Pending' },
    assignedDepartment: { type: String, enum: DEPARTMENTS, required: true },
    confirmationCount: { type: Number, default: 1 },
    history: [
      {
        _id: false,
        status: { type: String, enum: ['pending', 'in_progress', 'resolved'], required: true },
        at: { type: Date, default: Date.now },
      },
    ],
    resolutionImages: {
      before: { type: String },
      after: { type: String },
    },
  },
  { timestamps: true }
);

reportSchema.index({ location: '2dsphere' });
// same user cannot create two reports with the same clientId
reportSchema.index({ userId: 1, clientId: 1 }, { unique: true, partialFilterExpression: { clientId: { $type: 'string' } } });

module.exports = mongoose.model('Report', reportSchema);
