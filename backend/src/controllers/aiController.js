const fs = require('fs');
const { rawDetect } = require('../services/aiService');

const removeFile = (p) => p && fs.unlink(p, () => {});

// POST /ai/detect   (multipart/form-data: photo)
// Lets the phone talk only to the backend: it proxies the photo to the Python
// detector and returns the raw AI result (isHazard, hazardType, confidenceScore, ...).
exports.detect = async (req, res, next) => {
  const file = req.file;
  try {
    if (!file) return res.status(400).json({ message: 'photo is required (form field name: photo)' });
    const result = await rawDetect(file.path, file.mimetype);
    res.json(result);
  } catch (err) {
    next(err);
  } finally {
    removeFile(file && file.path);
  }
};
