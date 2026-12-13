module.exports = function requireAuth(req, res, next) {
  if (req.session && req.session.userId) {
    return next();
  }

  const isJsonRequest =
    req.xhr ||
    (req.headers.accept && req.headers.accept.includes('application/json')) ||
    (req.headers['content-type'] && req.headers['content-type'].includes('application/json'));

  if (isJsonRequest) {
    return res.status(401).json({
      status: false,
      message: 'Sesi login telah habis. Silakan login kembali.'
    });
  }

  return res.redirect('/login');
};
