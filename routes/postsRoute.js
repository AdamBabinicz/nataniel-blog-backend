const router = require('express').Router();
const { createPostCtrl, getAllPostsCtrl, getSinglePostCtrl, getPostCountCtrl, deletePostCtrl, updatePostCtrl, updatePostImageCtrl, toggleLikeCtrl } = require('../controllers/postsController');
const mediaUpload = require('../middlewares/mediaUpload');
const { verifyToken } = require('../middlewares/verifyToken');
const validateObjectId = require('../middlewares/validateObjectId');

const uploadFields = mediaUpload.fields([{ name: 'media', maxCount: 10 }, { name: 'image', maxCount: 1 }]);

router.route('/').post(verifyToken, uploadFields, createPostCtrl).get(getAllPostsCtrl);
router.route('/count').get(getPostCountCtrl);
router.route('/:id').get(validateObjectId, getSinglePostCtrl).delete(validateObjectId, verifyToken, deletePostCtrl).put(validateObjectId, verifyToken, updatePostCtrl);
router.route('/update-image/:id').put(validateObjectId, verifyToken, uploadFields, updatePostImageCtrl);
router.route('/like/:id').put(validateObjectId, verifyToken, toggleLikeCtrl);

module.exports = router;
