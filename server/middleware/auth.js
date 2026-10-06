const jwt = require('jsonwebtoken');

module.exports = (req, res, next) => {
  // EventSource (SSE) can't send headers, so also accept ?token=
  const authHeader = req.header('Authorization');
  const rawToken = req.query.token || (authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null);
  if (!rawToken) {
    return res.status(401).json({ message: 'No token, authorization denied' });
  }
  const token = rawToken;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: decoded.userId };
    next();
  } catch (err) {
    res.status(401).json({ message: 'Token is not valid' });
  }
};
