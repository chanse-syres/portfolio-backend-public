import { createHash, timingSafeEqual } from 'node:crypto';

function digest(token) {
  return createHash('sha256').update(token).digest();
}

export function collectionAccess(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();

  const expected = process.env.COLLECTION_WRITE_TOKEN;
  if (!expected || !/^[A-Za-z0-9._~+/-]{32,256}={0,2}$/.test(expected)) {
    return res.status(503).json({ Error: 'Collection editing is unavailable.' });
  }

  const bearer = /^Bearer ([A-Za-z0-9._~+/-]{32,256}={0,2})$/i.exec(req.get('Authorization') || '');
  if (!bearer || !timingSafeEqual(digest(expected), digest(bearer[1]))) {
    return res.set('WWW-Authenticate', 'Bearer realm="collection"')
      .status(401).json({ Error: 'A valid collection owner token is required.' });
  }
  return next();
}
