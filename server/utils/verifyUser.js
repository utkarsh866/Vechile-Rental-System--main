import jwt from 'jsonwebtoken';
import { errorHandler } from './error.js';

function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }

  const rawCookie = req.headers.cookie;
  if (rawCookie) {
    for (const part of rawCookie.split(';')) {
      const [key, ...valParts] = part.trim().split('=');
      if (key === 'access_token') {
        return decodeURIComponent(valParts.join('='));
      }
    }
  }

  return null;
}

export const verifyToken = (req, res, next) => {
  const token = extractToken(req);
  if (!token) {
    return next(errorHandler(401, 'Unauthorized: authentication required'));
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return next(errorHandler(401, 'Unauthorized: invalid or expired token'));
    }
    req.user = user;
    next();
  });
};

export const verifyAdmin = (req, res, next) => {
  verifyToken(req, res, (err) => {
    if (err) return next(err);
    if (!req.user || req.user.isAdmin !== true) {
      return next(errorHandler(403, 'Forbidden: administrator access required'));
    }
    next();
  });
};
