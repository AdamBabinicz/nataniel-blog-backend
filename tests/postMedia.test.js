const test = require('node:test');
const assert = require('node:assert/strict');
const { validateCreatePost, validateUpdatePost } = require('../models/Post');
const mediaUpload = require('../middlewares/mediaUpload');
const { cloudinaryRemoveMediaList } = require('../utils/cloudinary');

test('validateCreatePost accepts valid post and rejects short fields', () => {
  const ok = validateCreatePost({ title: 'Testowy wpis', description: 'To jest wystarczająco długi opis wpisu', category: 'podróże' });
  assert.equal(ok.error, undefined);
  const bad = validateCreatePost({ title: 'A', description: 'krótki', category: '' });
  assert.ok(bad.error);
});

test('validateUpdatePost allows partial updates', () => {
  assert.equal(validateUpdatePost({ title: 'Nowy tytuł' }).error, undefined);
  assert.ok(validateUpdatePost({ title: 'X' }).error);
});

test('mediaUpload enforces 30MB limit and 10 files max', () => {
  assert.equal(mediaUpload.limits.fileSize, 30 * 1024 * 1024);
  assert.equal(mediaUpload.limits.files, 10);
});

test('mediaUpload fileFilter allows images and videos, blocks svg/html/js', () => {
  const check = (mime) => new Promise((resolve) => {
    mediaUpload.fileFilter({}, { mimetype: mime }, (err, accepted) => resolve({ err, accepted }));
  });
  return Promise.all([
    check('image/jpeg'),
    check('image/png'),
    check('image/webp'),
    check('video/mp4'),
    check('video/webm'),
    check('video/quicktime'),
    check('image/svg+xml'),
    check('text/html'),
  ]).then(([jpg, png, webp, mp4, webm, mov, svg, html]) => {
    assert.equal(jpg.accepted, true);
    assert.equal(png.accepted, true);
    assert.equal(webp.accepted, true);
    assert.equal(mp4.accepted, true);
    assert.equal(webm.accepted, true);
    assert.equal(mov.accepted, true);
    assert.equal(svg.accepted, false);
    assert.equal(svg.err.statusCode, 400);
    assert.equal(html.accepted, false);
    assert.equal(html.err.statusCode, 400);
  });
});

test('cloudinaryRemoveMediaList ignores empty lists safely', async () => {
  await cloudinaryRemoveMediaList([]);
  await cloudinaryRemoveMediaList(null);
});
