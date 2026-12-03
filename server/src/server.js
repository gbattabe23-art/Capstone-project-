import { createServer } from 'node:http';
import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDatabase, Feedback, publicUser, Recognition, User } from './database.js';

const port = Number(process.env.PORT || 4000);
const jwtSecret = process.env.JWT_SECRET;
if (process.env.NODE_ENV === 'production' && (!jwtSecret || jwtSecret.length < 32)) {
  throw new Error('Set JWT_SECRET to at least 32 characters in production.');
}
if (process.env.NODE_ENV === 'production' && (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD)) {
  throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in production.');
}
const secret = jwtSecret || 'development-only-change-me';
let latestDevicePrediction = null;
let pendingDeviceCommand = null;
const deviceStatus = { online: false, state: 'offline', mode: null, error: '', lastSeenAt: null };
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((value) => value.trim());
const host = process.env.HOST || '0.0.0.0';
const clientDist = resolve(fileURLToPath(new URL('../../client/dist', import.meta.url)));
const piBridgePath = resolve(fileURLToPath(new URL('../../hardware/pi_prediction_bridge.py', import.meta.url)));
const sampleSenderPath = resolve(fileURLToPath(new URL('../../hardware/send_sample_prediction.py', import.meta.url)));
const contentTypes = {
  '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.woff2': 'font/woff2',
};

function passwordHash(password, salt) {
  return scryptSync(password, salt, 64).toString('hex');
}
function tokenFor(user) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const body = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: String(user._id ?? user.id), role: user.role, exp: Date.now() + 7 * 86400000 })}`;
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`;
}
async function getUser(req) {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return null;
  try {
    const [head, body, signature] = token.split('.');
    const expected = createHmac('sha256', secret).update(`${head}.${body}`).digest();
    const actual = Buffer.from(signature, 'base64url');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
    const claims = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (claims.exp < Date.now()) return null;
    return await User.findById(claims.sub);
  } catch { return null; }
}
function send(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(payload));
}
async function serveFrontend(pathname, res) {
  let requestedPath;
  try { requestedPath = decodeURIComponent(pathname); }
  catch { return send(res, 400, { error: 'Invalid URL path.' }); }
  const frontendPath = requestedPath === '/' ? '/index.html' : requestedPath;
  const file = resolve(clientDist, `.${frontendPath}`);
  if (file !== clientDist && !file.startsWith(`${clientDist}${sep}`)) return send(res, 403, { error: 'Forbidden.' });
  try {
    const content = await readFile(file);
    res.writeHead(200, { 'Content-Type': contentTypes[extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': extname(file) === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable' });
    return res.end(content);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    if (extname(requestedPath)) return send(res, 404, { error: 'File not found.' });
    try {
      const html = await readFile(resolve(clientDist, 'index.html'));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
      return res.end(html);
    } catch { return send(res, 503, { error: 'Frontend build is missing. Build client/dist before starting the production server.' }); }
  }
}
async function readBody(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 1_000_000) throw Object.assign(new Error('Request body is too large'), { status: 413 });
  }
  try { return raw ? JSON.parse(raw) : {}; }
  catch { throw Object.assign(new Error('Invalid JSON body'), { status: 400 }); }
}
function requireUser(user) {
  if (!user) throw Object.assign(new Error('Sign in required'), { status: 401 });
  return user;
}
function requireAdmin(user) {
  requireUser(user);
  if (user.role !== 'admin') throw Object.assign(new Error('Admin access required'), { status: 403 });
  return user;
}
function profile(user) { return { user: publicUser(user), token: tokenFor(user) }; }
function conflict(error) {
  return error?.code === 11000;
}
async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || await User.exists({ email })) return;
  const salt = randomBytes(16).toString('hex');
  try {
    await User.create({
      firstName: 'SignSense', lastName: 'Admin', username: 'signsense-admin', email,
      job: 'Administrator', age: 30, gender: 'Prefer not to say', state: 'India',
      passwordHash: passwordHash(password, salt), passwordSalt: salt, role: 'admin',
    });
    console.log(`Seeded admin account: ${email}`);
  } catch (error) { if (!conflict(error)) throw error; }
}

const server = createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Device-Key');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
  }
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const path = new URL(req.url, 'http://localhost').pathname;
  try {
    if (req.method === 'GET' && path === '/api/health') return send(res, 200, { ok: true, database: 'mongodb' });
    if (req.method === 'GET' && (path === '/api/device/bridge.py' || path === '/api/device/sample.py')) {
      const scriptPath = path.endsWith('/sample.py') ? sampleSenderPath : piBridgePath;
      const bridge = await readFile(scriptPath);
      res.writeHead(200, { 'Content-Type': 'text/x-python; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(bridge);
    }
    if (path === '/api/device/agent/command' && req.method === 'GET') {
      const key = process.env.DEVICE_API_KEY || '';
      const given = Buffer.from(String(req.headers['x-device-key'] || ''));
      const expected = Buffer.from(key);
      if (!key || given.length !== expected.length || !timingSafeEqual(given, expected)) return send(res, 401, { error: 'Device authentication failed.' });
      deviceStatus.online = true;
      deviceStatus.lastSeenAt = new Date().toISOString();
      if (deviceStatus.state === 'offline') deviceStatus.state = 'idle';
      const command = pendingDeviceCommand;
      pendingDeviceCommand = null;
      return send(res, 200, { command, status: deviceStatus });
    }
    if (path === '/api/device/agent/status' && req.method === 'POST') {
      const key = process.env.DEVICE_API_KEY || '';
      const given = Buffer.from(String(req.headers['x-device-key'] || ''));
      const expected = Buffer.from(key);
      if (!key || given.length !== expected.length || !timingSafeEqual(given, expected)) return send(res, 401, { error: 'Device authentication failed.' });
      const body = await readBody(req);
      if (!['idle', 'starting', 'running', 'stopping', 'error', 'offline'].includes(body.state)) return send(res, 400, { error: 'Invalid device state.' });
      deviceStatus.online = body.state !== 'offline';
      deviceStatus.state = body.state;
      deviceStatus.mode = ['single', 'double'].includes(body.mode) ? body.mode : null;
      deviceStatus.error = String(body.error || '').slice(0, 240);
      deviceStatus.lastSeenAt = new Date().toISOString();
      return send(res, 200, { ok: true });
    }
    if (req.method === 'POST' && path === '/api/device/prediction') {
      const deviceKey = process.env.DEVICE_API_KEY;
      if (!deviceKey) return send(res, 503, { error: 'Device prediction bridge is not configured.' });
      const providedKey = Buffer.from(String(req.headers['x-device-key'] || ''));
      const expectedKey = Buffer.from(deviceKey);
      if (providedKey.length !== expectedKey.length || !timingSafeEqual(providedKey, expectedKey)) {
        return send(res, 401, { error: 'Device authentication failed.' });
      }
      const body = await readBody(req);
      const predictedText = String(body.predictedText || '').trim();
      const confidence = body.confidence == null ? null : Number(body.confidence);
      if (!predictedText || predictedText.length > 100) return send(res, 400, { error: 'Prediction must contain 1 to 100 characters.' });
      if (confidence !== null && (!Number.isFinite(confidence) || confidence < 0 || confidence > 1)) {
        return send(res, 400, { error: 'Confidence must be between 0 and 1.' });
      }
      latestDevicePrediction = {
        id: randomUUID(), predictedText, confidence,
        source: String(body.source || 'glove').slice(0, 40), updatedAt: new Date().toISOString(),
      };
      return send(res, 202, { accepted: true, id: latestDevicePrediction.id });
    }
    const user = await getUser(req);
    if (req.method === 'GET' && path === '/api/device/prediction') {
      requireUser(user);
      return send(res, 200, { prediction: latestDevicePrediction });
    }
    if (req.method === 'GET' && path === '/api/device/status') {
      requireUser(user);
      const lastSeen = deviceStatus.lastSeenAt ? Date.now() - Date.parse(deviceStatus.lastSeenAt) : Infinity;
      const online = lastSeen < 5000 && deviceStatus.state !== 'offline';
      return send(res, 200, { device: { ...deviceStatus, online, state: online ? deviceStatus.state : 'offline' } });
    }
    if (req.method === 'POST' && path === '/api/device/control') {
      requireUser(user);
      const lastSeen = deviceStatus.lastSeenAt ? Date.now() - Date.parse(deviceStatus.lastSeenAt) : Infinity;
      if (lastSeen >= 5000) return send(res, 503, { error: 'The Raspberry Pi agent is offline. Start the Pi bridge first.' });
      const body = await readBody(req);
      if (!['start', 'stop'].includes(body.action)) return send(res, 400, { error: 'Choose start or stop.' });
      if (body.action === 'start' && !['single', 'double'].includes(body.mode)) return send(res, 400, { error: 'Choose single or double glove.' });
      pendingDeviceCommand = { id: randomUUID(), action: body.action, mode: body.action === 'start' ? body.mode : null };
      deviceStatus.state = body.action === 'start' ? 'starting' : 'stopping';
      deviceStatus.mode = body.action === 'start' ? body.mode : deviceStatus.mode;
      deviceStatus.error = '';
      return send(res, 202, { accepted: true, commandId: pendingDeviceCommand.id });
    }
    if (req.method === 'POST' && path === '/api/auth/register') {
      const b = await readBody(req);
      const fields = ['firstName','lastName','username','email','job','age','gender','state','password'];
      if (fields.some((key) => !String(b[key] ?? '').trim())) return send(res, 400, { error: 'Complete all required fields.' });
      if (!/^\S+@\S+\.\S+$/.test(b.email)) return send(res, 400, { error: 'Enter a valid email address.' });
      if (String(b.password).length < 8) return send(res, 400, { error: 'Password must contain at least 8 characters.' });
      if (!Number.isInteger(Number(b.age)) || Number(b.age) < 1 || Number(b.age) > 120) return send(res, 400, { error: 'Enter a valid age.' });
      const salt = randomBytes(16).toString('hex');
      try {
        const account = await User.create({
          firstName: b.firstName, lastName: b.lastName, username: b.username,
          email: b.email, job: b.job, age: Number(b.age), gender: b.gender, state: b.state,
          passwordHash: passwordHash(b.password, salt), passwordSalt: salt,
        });
        return send(res, 201, profile(account));
      } catch (error) {
        if (conflict(error)) return send(res, 409, { error: 'That email or username is already registered.' });
        if (error.name === 'ValidationError') return send(res, 400, { error: 'Please check the account details and try again.' });
        throw error;
      }
    }
    if (req.method === 'POST' && path === '/api/auth/login') {
      const b = await readBody(req);
      const account = await User.findOne({ email: String(b.email || '').trim().toLowerCase() }).select('+passwordHash +passwordSalt');
      const providedHash = account ? passwordHash(String(b.password || ''), account.passwordSalt) : '';
      const matches = account && timingSafeEqual(Buffer.from(providedHash, 'hex'), Buffer.from(account.passwordHash, 'hex'));
      if (!matches) return send(res, 401, { error: 'Email or password is incorrect.' });
      if (b.role && b.role !== account.role) return send(res, 403, { error: `This account does not have the ${b.role} role.` });
      return send(res, 200, profile(account));
    }
    if (req.method === 'GET' && path === '/api/auth/me') return send(res, 200, { user: publicUser(requireUser(user)) });
    if (req.method === 'GET' && path === '/api/recognitions') {
      const me = requireUser(user);
      const rows = await Recognition.find({ user: me._id }).sort({ _id: -1 }).limit(200).lean();
      return send(res, 200, { recognitions: rows.map((row) => ({ id: String(row._id), predictedText: row.predictedText, confidence: row.confidence, source: row.source, createdAt: row.createdAt })) });
    }
    if (req.method === 'POST' && path === '/api/recognitions') {
      const me = requireUser(user); const b = await readBody(req);
      const text = String(b.predictedText || '').trim();
      const confidence = b.confidence == null ? null : Number(b.confidence);
      if (!text || text.length > 100) return send(res, 400, { error: 'Prediction must contain 1 to 100 characters.' });
      if (confidence !== null && (!Number.isFinite(confidence) || confidence < 0 || confidence > 1)) return send(res, 400, { error: 'Confidence must be between 0 and 1.' });
      const record = await Recognition.create({ user: me._id, predictedText: text, confidence, source: String(b.source || 'glove').slice(0, 40) });
      return send(res, 201, { id: String(record._id), predictedText: text, confidence });
    }
    if (req.method === 'POST' && path === '/api/feedback') {
      const me = requireUser(user); const b = await readBody(req);
      const originalText = String(b.originalText || '').trim(); const predictedText = String(b.predictedText || '').trim();
      if (!originalText || !predictedText || originalText.length > 25 || predictedText.length > 25) return send(res, 400, { error: 'Enter an original and predicted sign, up to 25 characters each.' });
      const record = await Feedback.create({ user: me._id, originalText, predictedText, comments: String(b.comments || '').trim().slice(0, 2000) });
      return send(res, 201, { id: String(record._id), message: 'Feedback submitted.' });
    }
    if (req.method === 'GET' && path === '/api/admin/recognitions') {
      requireAdmin(user);
      const rows = await Recognition.find().populate('user', 'username').sort({ _id: -1 }).limit(5000).lean();
      const recognitions = rows.map((row) => ({ id: String(row._id), username: row.user?.username || 'Unknown user', predictedText: row.predictedText, confidence: row.confidence, createdAt: row.createdAt }));
      return send(res, 200, { recognitions });
    }
    if (req.method === 'GET' && path === '/api/admin/users') {
      requireAdmin(user);
      const rows = await User.find().select('-passwordHash -passwordSalt').sort({ _id: -1 }).lean();
      const users = rows.map((row) => ({ id: String(row._id), firstName: row.firstName, lastName: row.lastName, username: row.username, email: row.email, job: row.job, age: row.age, gender: row.gender, state: row.state, role: row.role, createdAt: row.createdAt }));
      return send(res, 200, { users });
    }
    if (req.method === 'GET' && path === '/api/admin/feedback') {
      requireAdmin(user);
      const rows = await Feedback.find().populate('user', 'username email').sort({ _id: -1 }).lean();
      const feedback = rows.map((row) => ({ id: String(row._id), originalText: row.originalText, predictedText: row.predictedText, comments: row.comments, status: row.status, createdAt: row.createdAt, username: row.user?.username, email: row.user?.email }));
      return send(res, 200, { feedback });
    }
    if (req.method === 'GET' && path === '/api/admin/stats') {
      requireAdmin(user);
      const [users, recognitions, feedback, recentRows, recentUsers, latestFeedbackRows] = await Promise.all([
        User.countDocuments({ role: 'user' }), Recognition.countDocuments(), Feedback.countDocuments(),
        Recognition.find().populate('user', 'username').sort({ _id: -1 }).limit(10).lean(),
        User.find({ role: 'user' }).select('firstName lastName username createdAt').sort({ _id: -1 }).limit(5).lean(),
        Feedback.find().populate('user', 'username').sort({ _id: -1 }).limit(5).lean(),
      ]);
      const recent = recentRows.map((row) => ({ predictedText: row.predictedText, confidence: row.confidence, createdAt: row.createdAt, username: row.user?.username || 'Unknown user' }));
      const feedbackItems = latestFeedbackRows.map((row) => ({ originalText: row.originalText, predictedText: row.predictedText, comments: row.comments, createdAt: row.createdAt, username: row.user?.username || 'Unknown user' }));
      const userItems = recentUsers.map((row) => ({ firstName: row.firstName, lastName: row.lastName, username: row.username, createdAt: row.createdAt }));
      return send(res, 200, { users, recognitions, feedback, recent, recentUsers: userItems, latestFeedback: feedbackItems });
    }
    if (path === '/api' || path.startsWith('/api/')) return send(res, 404, { error: 'Route not found.' });
    if (req.method === 'GET' || req.method === 'HEAD') return serveFrontend(path, res);
    return send(res, 404, { error: 'Route not found.' });
  } catch (error) {
    if (!error.status || error.status >= 500) console.error(error);
    return send(res, error.status || 500, { error: error.status ? error.message : 'Internal server error.' });
  }
});

connectDatabase(process.env.MONGODB_URI)
  .then(seedAdmin)
  .then(() => server.listen(port, host, () => console.log(`SignSense API listening on ${host}:${port}`)))
  .catch((error) => { console.error('Unable to start API:', error.message); process.exitCode = 1; });
