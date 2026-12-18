const fs = require('fs');
const path = require('path');
const asyncHandler = require('express-async-handler');
const { Post, validateCreatePost, validateUpdatePost } = require('../models/Post');
const { cloudinaryUploadImage, cloudinaryRemoveImage, cloudinaryRemoveMediaList } = require('../utils/cloudinary');
const { Comment } = require('../models/Comment');

const uploadDir = path.resolve(__dirname, '../images');

function extractUploadedFiles(req) {
  const list = [];
  if (req.files && Array.isArray(req.files.media)) list.push(...req.files.media);
  if (req.files && Array.isArray(req.files.image)) list.push(...req.files.image);
  if (req.file) list.push(req.file);
  return list;
}

async function cleanupLocalFiles(files) {
  await Promise.all(files.map((f) => {
    const safePath = path.resolve(uploadDir, path.basename(f.filename));
    if (!safePath.startsWith(uploadDir + path.sep)) return Promise.resolve();
    return fs.promises.unlink(safePath).catch(() => {});
  }));
}

async function uploadMediaFiles(files) {
  const uploaded = [];
  try {
    for (const file of files) {
      const safePath = path.resolve(uploadDir, path.basename(file.filename));
      if (!safePath.startsWith(uploadDir + path.sep)) throw new Error('Nieprawidłowa ścieżka pliku');
      const result = await cloudinaryUploadImage(safePath);
      uploaded.push({
        url: result.secure_url,
        publicId: result.public_id,
        resourceType: result.resource_type === 'video' ? 'video' : 'image',
      });
    }
    return uploaded;
  } catch (err) {
    await cloudinaryRemoveMediaList(uploaded).catch(() => {});
    throw err;
  }
}

module.exports.createPostCtrl = asyncHandler(async (req, res) => {
  const files = extractUploadedFiles(req);
  if (files.length === 0) {
    return res.status(400).json({ message: 'Nie wybrano żadnego zdjęcia ani filmu' });
  }
  const { error } = validateCreatePost(req.body);
  if (error) {
    await cleanupLocalFiles(files);
    return res.status(400).json({ message: error.details[0].message });
  }
  let media;
  try {
    media = await uploadMediaFiles(files);
  } finally {
    await cleanupLocalFiles(files);
  }
  const firstImage = media.find((m) => m.resourceType === 'image');
  const post = await Post.create({
    title: req.body.title,
    description: req.body.description,
    category: req.body.category,
    user: req.user.id,
    image: firstImage ? { url: firstImage.url, publicId: firstImage.publicId } : { url: '', publicId: null },
    media,
  });
  res.status(201).json(post);
});

module.exports.getAllPostsCtrl = asyncHandler(async (req, res) => {
  const POST_PER_PAGE = 3;
  const { pageNumber, category } = req.query;
  let posts;
  if (pageNumber) {
    posts = await Post.find().skip((pageNumber - 1) * POST_PER_PAGE).limit(POST_PER_PAGE).sort({ createdAt: -1 }).populate('user', ['-password']);
  } else if (category) {
    posts = await Post.find({ category }).sort({ createdAt: -1 }).populate('user', ['-password']);
  } else {
    posts = await Post.find().sort({ createdAt: -1 }).populate('user', ['-password']);
  }
  res.status(200).json(posts);
});

module.exports.getSinglePostCtrl = asyncHandler(async (req, res) => {
  const post = await Post.findById(req.params.id).populate('user', ['-password']).populate('comments');
  if (!post) return res.status(404).json({ message: 'Postu nie znaleziono' });
  res.status(200).json(post);
});

module.exports.getPostCountCtrl = asyncHandler(async (req, res) => {
  const count = await Post.count();
  res.status(200).json(count);
});

module.exports.deletePostCtrl = asyncHandler(async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: 'Posta nie znaleziono' });
  if (req.user.isAdmin || req.user.id === post.user.toString()) {
    await Post.findByIdAndDelete(req.params.id);
    if (Array.isArray(post.media) && post.media.length > 0) {
      await cloudinaryRemoveMediaList(post.media);
    } else if (post.image && post.image.publicId) {
      await cloudinaryRemoveImage(post.image.publicId);
    }
    await Comment.deleteMany({ postId: post._id });
    res.status(200).json({ message: 'Post został pomyślnie usunięty', postId: post._id });
  } else {
    res.status(403).json({ message: 'Odmowa dostępu, dostęp zabroniony' });
  }
});

module.exports.updatePostCtrl = asyncHandler(async (req, res) => {
  const { error } = validateUpdatePost(req.body);
  if (error) return res.status(400).json({ message: error.details[0].message });
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: 'Postu nie znaleziono' });
  if (req.user.id !== post.user.toString()) return res.status(403).json({ message: 'Odmowa dostępu, nie masz pozwolenia' });
  const updatedPost = await Post.findByIdAndUpdate(req.params.id, { $set: { title: req.body.title, description: req.body.description, category: req.body.category } }, { new: true }).populate('user', ['-password']).populate('comments');
  res.status(200).json(updatedPost);
});

module.exports.updatePostImageCtrl = asyncHandler(async (req, res) => {
  const files = extractUploadedFiles(req);
  if (files.length === 0) return res.status(400).json({ message: 'Nie wybrano żadnego zdjęcia ani filmu' });
  const post = await Post.findById(req.params.id);
  if (!post) {
    await cleanupLocalFiles(files);
    return res.status(404).json({ message: 'Nie znaleziono posta' });
  }
  if (req.user.id !== post.user.toString()) {
    await cleanupLocalFiles(files);
    return res.status(403).json({ message: 'Odmowa dostępu, nie masz pozwolenia' });
  }
  let media;
  try {
    media = await uploadMediaFiles(files);
  } finally {
    await cleanupLocalFiles(files);
  }
  if (Array.isArray(post.media) && post.media.length > 0) {
    await cloudinaryRemoveMediaList(post.media);
  } else if (post.image && post.image.publicId) {
    await cloudinaryRemoveImage(post.image.publicId);
  }
  const firstImage = media.find((m) => m.resourceType === 'image');
  const updatedPost = await Post.findByIdAndUpdate(req.params.id, { $set: { media, image: firstImage ? { url: firstImage.url, publicId: firstImage.publicId } : { url: '', publicId: null } } }, { new: true }).populate('user', ['-password']).populate('comments');
  res.status(200).json(updatedPost);
});

module.exports.toggleLikeCtrl = asyncHandler(async (req, res) => {
  const loggedInUser = req.user.id;
  const { id: postId } = req.params;
  let post = await Post.findById(postId);
  if (!post) return res.status(404).json({ message: 'Nie znaleziono posta' });
  const isPostAlreadyLiked = post.likes.find((user) => user.toString() === loggedInUser);
  if (isPostAlreadyLiked) {
    post = await Post.findByIdAndUpdate(postId, { $pull: { likes: loggedInUser } }, { new: true });
  } else {
    post = await Post.findByIdAndUpdate(postId, { $push: { likes: loggedInUser } }, { new: true });
  }
  res.status(200).json(post);
});
