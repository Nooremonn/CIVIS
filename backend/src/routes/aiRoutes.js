const router = require('express').Router();
const auth = require('../middleware/auth');
const upload = require('../middleware/upload');
const { detect } = require('../controllers/aiController');

router.use(auth);

// The app uploads the photo to the backend, which forwards it to the AI service.
router.post('/detect', upload.single('photo'), detect);

module.exports = router;
