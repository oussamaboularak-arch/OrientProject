const { app } = require('electron');
const os = require('os');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const TRIAL_DURATION_MS = 365 * 24 * 60 * 60 * 1000;

function getPrimaryIPv4() {
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '0.0.0.0';
}

function getFirstMac() {
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name] || []) {
      if (!iface.internal && iface.mac && iface.mac !== '00:00:00:00:00:00') {
        return iface.mac;
      }
    }
  }
  return '00:00:00:00:00:00';
}

function computeDeviceId() {
  const material = [
    os.hostname(),
    os.platform(),
    os.arch(),
    getFirstMac(),
  ].join('|');
  return crypto.createHash('sha256').update(material).digest('hex');
}

function getStoragePath() {
  const isDev = !app.isPackaged;
  if (isDev) {
    const dir = path.resolve(__dirname, '../../database');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    return path.join(dir, 'license.json');
  }
  const dir = path.join(app.getPath('userData'), 'data');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, 'license.json');
}

function readState() {
  const file = getStoragePath();
  try {
    if (fs.existsSync(file)) {
      const raw = fs.readFileSync(file, 'utf8');
      return JSON.parse(raw);
    }
  } catch (e) {
    // fallthrough
  }
  return null;
}

function writeState(state) {
  const file = getStoragePath();
  fs.writeFileSync(file, JSON.stringify(state, null, 2), 'utf8');
}

function ensureInitialized() {
  let state = readState();
  const now = Date.now();
  const deviceId = computeDeviceId();
  const ip = getPrimaryIPv4();

  if (!state) {
    state = {
      deviceId,
      firstLaunchAt: now,
      firstLaunchIp: ip,
      trialStartedAt: now,
      activatedAt: null,
      activationCode: null,
      activationPayload: null,
    };
    writeState(state);
  } else {
    // If copied to another machine (deviceId mismatch), block unless already activated for this device
    if (state.deviceId !== deviceId) {
      state.deviceMismatch = true;
    } else {
      state.deviceMismatch = false;
    }
    // Update last known IP (non-authoritative)
    state.lastIp = ip;
    writeState(state);
  }
  return state;
}

// Activation code format (Base64 JSON).signatureBase64, where signature is RSA-SHA256 over the base64 JSON using admin private key.
// JSON payload must contain: { deviceId: string, issuedAt: number }
// Public key must be embedded here.
const PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAzEyz6opyBDkI+uvW4xbn
tYMDmZ5C++JLHahbhp7GtKNNjukpCkBIDxSmbHvlpeLvfIsvjvKlJUSW4YlRgkH4
gWrIRGGAKhVotlTUQaBaRO7B5x4umWYEfM36NtY3DrLoYau8g0ZqvPmGO69ftgEH
haF4plpohvgb2YIrjftsS8UhHqzpU1WxisVVUwyDw4Ehvax/RkhJKDPUwA9NIaX3
TC9oSUEPZ1Dh3ZtBw8Ky/h/KTZQHkO91pnbuzTYj6u/iVozO4ZXP8loyq37cqNfR
WNtrAc7kug3yEH7KXQzx3e8a77DUUCb6v0mkH4TuNkqOsN4QBY/igKb8CyV/V0i/
YwIDAQAB
-----END PUBLIC KEY-----`

function parseActivationCode(code) {
  if (!code || typeof code !== 'string' || !code.includes('.')) return null;
  const [payloadB64, sigB64] = code.split('.');
  try {
    const payloadJson = Buffer.from(payloadB64, 'base64').toString('utf8');
    const payload = JSON.parse(payloadJson);
    const signature = Buffer.from(sigB64, 'base64');
    return { payload, payloadB64, signature };
  } catch {
    return null;
  }
}

function verifyActivationCode(code, expectedDeviceId) {
  const parsed = parseActivationCode(code);
  if (!parsed) return { ok: false, reason: 'invalid_format' };
  const { payload, payloadB64, signature } = parsed;
  if (!payload || payload.deviceId !== expectedDeviceId) {
    return { ok: false, reason: 'device_mismatch' };
  }
  try {
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(payloadB64);
    verifier.end();
    const ok = verifier.verify(PUBLIC_KEY_PEM, signature);
    return ok ? { ok: true, payload } : { ok: false, reason: 'bad_signature' };
  } catch (e) {
    return { ok: false, reason: 'verify_error', error: e.message };
  }
}

function getStatus() {
  const state = ensureInitialized();
  const now = Date.now();
  const trialOk = now - state.trialStartedAt <= TRIAL_DURATION_MS;
  const activated = !!state.activatedAt;
  const status = {
    activated,
    trialOk,
    deviceMismatch: !!state.deviceMismatch,
    deviceId: state.deviceId,
    firstLaunchAt: state.firstLaunchAt,
    firstLaunchIp: state.firstLaunchIp,
    lastIp: state.lastIp || state.firstLaunchIp,
    activationPayload: state.activationPayload || null,
    trialStartedAt: state.trialStartedAt,
    trialEndsAt: state.trialStartedAt + TRIAL_DURATION_MS,
    trialDurationMs: TRIAL_DURATION_MS,
  };
  return status;
}

function activate(code) {
  const state = ensureInitialized();
  if (state.deviceMismatch) {
    return { success: false, error: 'device_mismatch' };
  }
  const result = verifyActivationCode(code, state.deviceId);
  if (!result.ok) {
    return { success: false, error: result.reason };
  }
  state.activationCode = code;
  state.activationPayload = result.payload;
  state.activatedAt = Date.now();
  writeState(state);
  return { success: true };
}

module.exports = {
  getStatus,
  activate,
  ensureInitialized,
  computeDeviceId,
  getPrimaryIPv4,
};
