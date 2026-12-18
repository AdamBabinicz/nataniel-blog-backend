const notFound = (req, res, next) => {
  const error = new Error('Not found - ' + req.originalUrl);
  res.status(404);
  next(error);
};

const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || (res.statusCode === 200 ? 500 : res.statusCode);
  let message = err.message;
  if (err.name === 'MulterError') {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') message = 'Plik jest za duży (maks. 30 MB na plik)';
    else if (err.code === 'LIMIT_FILE_COUNT') message = 'Możesz dodać maksymalnie 10 plików';
  }
  res.status(statusCode).json({ message, stack: process.env.NODE_ENV === 'production' ? null : err.stack });
};

module.exports = { errorHandler, notFound };
