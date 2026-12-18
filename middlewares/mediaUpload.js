const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};

const uploadDir = path.resolve(__dirname, '../images');

const mediaStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const ext = MIME_TO_EXT[file.mimetype] || '';
    cb(null, Date.now() + '-' + crypto.randomUUID() + ext);
  },
});

const mediaUpload = multer({
  storage: mediaStorage,
  fileFilter: function (req, file, cb) {
    if (MIME_TO_EXT[file.mimetype]) {
      cb(null, true);
    } else {
      const err = new Error('Nieobsługiwany format pliku (dozwolone: JPG, PNG, WEBP, GIF, MP4, WEBM, MOV)');
      err.statusCode = 400;
      cb(err, false);
    }
  },
  limits: { fileSize: 30 * 1024 * 1024, files: 10 },
});

module.exports = mediaUpload;
