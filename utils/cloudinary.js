const cloudinary = require('cloudinary');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const cloudinaryUploadImage = async (fileToUpload) => {
  try {
    return await cloudinary.v2.uploader.upload(fileToUpload, { resource_type: 'auto' });
  } catch (error) {
    console.log(error);
    throw new Error('Wewnętrzny błąd serwera (cloudinary)');
  }
};

const cloudinaryRemoveImage = async (imagePublicId, resourceType = 'image') => {
  if (!imagePublicId) return null;
  try {
    const type = resourceType === 'video' ? 'video' : 'image';
    return await cloudinary.v2.uploader.destroy(imagePublicId, { resource_type: type });
  } catch (error) {
    console.log(error);
    throw new Error('Wewnętrzny błąd serwera (cloudinary)');
  }
};

const cloudinaryRemoveMultipleImage = async (publicIds) => {
  if (!publicIds || !publicIds.length) return null;
  try {
    return await cloudinary.v2.api.delete_resources(publicIds);
  } catch (error) {
    console.log(error);
    throw new Error('Wewnętrzny błąd serwera (cloudinary)');
  }
};

const cloudinaryRemoveMediaList = async (mediaItems) => {
  if (!Array.isArray(mediaItems) || mediaItems.length === 0) return;
  for (const item of mediaItems) {
    if (item && item.publicId) {
      await cloudinaryRemoveImage(item.publicId, item.resourceType || 'image');
    }
  }
};

module.exports = { cloudinaryUploadImage, cloudinaryRemoveImage, cloudinaryRemoveMultipleImage, cloudinaryRemoveMediaList };
