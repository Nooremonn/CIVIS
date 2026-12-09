const mongoose = require('mongoose');

// One row per real event on the account (sign-in, report submitted, status moved,
// password/email changed). The app only ever shows what is stored here.
const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: ['welcome', 'login', 'report', 'status', 'account'],
      required: true,
    },
    title: { type: String, required: true },
    body: { type: String, default: '' },
    reportId: { type: mongoose.Schema.Types.ObjectId, ref: 'Report' },
    read: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
