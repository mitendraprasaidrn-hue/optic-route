import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import express from 'express';
import mysql from 'mysql2/promise';
import QRCode from 'qrcode';
import { Client as SshClient } from 'ssh2';
import { createServer as createViteServer } from 'vite';
import {
  buildLiveGuidePdfDoc,
  LIVE_GUIDE_FILENAME,
} from './src/utils/generateLiveGuidePdf.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = 3000;

type RoleId = 'super_admin' | 'network_engineer' | 'field_technician' | 'viewer';
const ALLOWED_ROLES = new Set<RoleId>([
  'super_admin',
  'network_engineer',
  'field_technician',
  'viewer',
]);

interface HashedSecret {
  salt: string;
  hash: string;
}

interface TotpState {
  enabled: boolean;
  secret: string | null;
  pendingSecret: string | null;
  lastUsedStep: number | null;
  backupCodes: HashedSecret[];
}

interface StoredOperator {
  username: string;
  displayName: string;
  role: RoleId;
  salt: string;
  hash: string;
  recoverySalt: string;
  recoveryHash: string;
  totp: TotpState;
  active: boolean;
  createdAt: string;
}

interface SessionRecord {
  username: string;
  displayName: string;
  role: RoleId;
  expiresAt: number;
}

interface Pending2faChallenge {
  username: string;
  displayName: string;
  role: RoleId;
  envManaged: boolean;
  expiresAt: number;
  attempts: number;
}

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const CHALLENGE_2FA_TTL_MS = 5 * 60 * 1000;
const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,32}$/;
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const TOTP_ISSUER = 'OptiRoute Console';
const OWNER_ADMIN_EMAIL = 'mitendraprasaidrn@gmail.com';

function loadFirebaseApiKey(): string | null {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as { apiKey?: unknown };
    return typeof parsed.apiKey === 'string' && parsed.apiKey.trim().length > 0
      ? parsed.apiKey.trim()
      : null;
  } catch {
    return null;
  }
}

const FIREBASE_API_KEY = loadFirebaseApiKey();

async function verifyOwnerFirebaseToken(
  idToken: string
): Promise<{ ok: true; email: string } | { ok: false; reason: 'invalid' | 'not_owner' | 'unavailable' }> {
  if (!FIREBASE_API_KEY) {
    return { ok: false, reason: 'unavailable' };
  }
  try {
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!response.ok) {
      return { ok: false, reason: 'invalid' };
    }
    const data = (await response.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean; disabled?: boolean }>;
    };
    const account = Array.isArray(data.users) ? data.users[0] : null;
    if (!account || account.disabled || !account.email || account.emailVerified !== true) {
      return { ok: false, reason: 'invalid' };
    }
    const normalizedEmail = account.email.trim().toLowerCase();
    if (!safeEqualStrings(normalizedEmail, OWNER_ADMIN_EMAIL)) {
      return { ok: false, reason: 'not_owner' };
    }
    return { ok: true, email: normalizedEmail };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}

async function verifyAnyFirebaseToken(
  idToken: string
): Promise<{ ok: true; email: string } | { ok: false }> {
  if (!FIREBASE_API_KEY || !idToken || idToken.length > 8192) {
    return { ok: false };
  }
  try {
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!response.ok) return { ok: false };
    const data = (await response.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean; disabled?: boolean }>;
    };
    const account = Array.isArray(data.users) ? data.users[0] : null;
    if (!account || account.disabled || !account.email || account.emailVerified !== true) {
      return { ok: false };
    }
    return { ok: true, email: account.email.trim().toLowerCase() };
  } catch {
    return { ok: false };
  }
}

async function verifyProtectedCaller(
  req: express.Request
): Promise<{ ok: true; actor: string } | { ok: false }> {
  const sessionCtx = extractBearerSession(req);
  if (sessionCtx) {
    return { ok: true, actor: sessionCtx.session.username };
  }
  const firebaseHeader = req.headers['x-firebase-id-token'];
  const idToken = typeof firebaseHeader === 'string' ? firebaseHeader.trim() : '';
  if (idToken) {
    const fb = await verifyAnyFirebaseToken(idToken);
    if (fb.ok) {
      return { ok: true, actor: fb.email };
    }
  }
  return { ok: false };
}

function isSafeExternalHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host === 'metadata' ||
      host === 'metadata.google.internal' ||
      host === '100.100.100.200' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '::' ||
      host.startsWith('::ffff:') ||
      host.startsWith('fe80:') ||
      host.startsWith('fc') ||
      host.startsWith('fd')
    ) {
      return false;
    }
    if (/^(127\.|10\.|169\.254\.|192\.168\.|0\.)/.test(host)) return false;
    const m100 = host.match(/^100\.(\d+)\./);
    if (m100) {
      const second = Number(m100[1]);
      if (second >= 64 && second <= 127) return false;
    }
    const m172 = host.match(/^172\.(\d+)\./);
    if (m172) {
      const second = Number(m172[1]);
      if (second >= 16 && second <= 31) return false;
    }
    return true;
  } catch {
    return false;
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getNotificationGatewayConfig() {
  const twilioSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const twilioToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const twilioFrom = (process.env.TWILIO_SMS_FROM || '').trim();
  const smsUrl = (process.env.SMS_API_URL || '').trim();
  const smsKey = (process.env.SMS_API_KEY || '').trim();
  const smsSender = (process.env.SMS_SENDER_ID || 'OptiRoute').trim();
  const smsCustomProvider = (process.env.SMS_API_PROVIDER || '').trim();

  const waPhoneId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  const waToken = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
  const waUrl = (process.env.WHATSAPP_API_URL || '').trim();

  const twilioReady = Boolean(twilioSid && twilioToken && twilioFrom);
  const customSmsReady = Boolean(smsUrl && smsKey && isSafeExternalHttpsUrl(smsUrl));
  const metaWaReady = Boolean(waPhoneId && waToken);
  const customWaReady = Boolean(waUrl && waToken && isSafeExternalHttpsUrl(waUrl));

  return {
    twilioSid,
    twilioToken,
    twilioFrom,
    smsUrl,
    smsKey,
    smsSender,
    waPhoneId,
    waToken,
    waUrl,
    twilioReady,
    customSmsReady,
    metaWaReady,
    customWaReady,
    smsConfigured: twilioReady || customSmsReady,
    smsProvider: twilioReady
      ? 'Twilio SMS API'
      : customSmsReady
        ? smsCustomProvider || 'Custom HTTPS SMS API'
        : 'Not configured',
    whatsappConfigured: metaWaReady || customWaReady,
    whatsappProvider: metaWaReady
      ? 'Meta WhatsApp Cloud API'
      : customWaReady
        ? 'Custom HTTPS WhatsApp API'
        : 'Not configured',
    geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
  };
}

function createEmptyTotpState(): TotpState {
  return {
    enabled: false,
    secret: null,
    pendingSecret: null,
    lastUsedStep: null,
    backupCodes: [],
  };
}

// In-memory server auth store (salted scrypt hashes only, never plaintext)
let claimedAdminUsername: string | null = null;
const envAdminTotp: TotpState = createEmptyTotpState();
const operatorsByUsername = new Map<string, StoredOperator>();
const activeSessions = new Map<string, SessionRecord>();
const pending2faChallenges = new Map<string, Pending2faChallenge>();
const failedAttemptsByIp = new Map<string, { count: number; resetAt: number }>();

function getEnvAdminCredentials(): { username: string; password: string } | null {
  const password = (process.env.ADMIN_PASSWORD || '').trim();
  if (!password) return null;
  const username = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
  return { username, password };
}

function isEnvManagedUsername(username: string): boolean {
  const envAdmin = getEnvAdminCredentials();
  return Boolean(envAdmin && safeEqualStrings(username, envAdmin.username));
}

function getTotpStateForUsername(username: string): TotpState | null {
  if (isEnvManagedUsername(username)) {
    return envAdminTotp;
  }
  const op = operatorsByUsername.get(username);
  return op ? op.totp : null;
}

function hashSecret(secret: string, salt?: string): HashedSecret {
  const resolvedSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, resolvedSalt, 64).toString('hex');
  return { salt: resolvedSalt, hash: derived };
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifySecretHash(secret: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return safeEqualStrings(derived, expectedHash);
}

function generateRecoveryKey(): string {
  const hex = crypto.randomBytes(8).toString('hex').toUpperCase();
  return `OR-${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}`;
}

function normalizeRecoveryKey(raw: string): string {
  return raw.trim().toUpperCase();
}

// RFC 4648 Base32 encoding/decoding & RFC 6238 TOTP (HMAC-SHA1, 6 digits, 30s period)
function encodeBase32(bytes: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(base32: string): Buffer {
  const cleaned = base32.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function generateTotpSecret(): string {
  return encodeBase32(crypto.randomBytes(20));
}

function computeTotpCode(secretBase32: string, stepCounter: number): string {
  const keyBuf = decodeBase32(secretBase32);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(stepCounter));
  const hmac = crypto.createHmac('sha1', keyBuf).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, '0');
}

function verifyTotpCode(
  secretBase32: string,
  rawCode: string,
  lastUsedStep: number | null
): { valid: boolean; matchedStep: number | null } {
  const cleaned = rawCode.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleaned)) {
    return { valid: false, matchedStep: null };
  }
  const currentStep = Math.floor(Date.now() / 30_000);
  for (const delta of [-1, 0, 1]) {
    const step = currentStep + delta;
    if (lastUsedStep !== null && step <= lastUsedStep) continue;
    const expected = computeTotpCode(secretBase32, step);
    if (safeEqualStrings(cleaned, expected)) {
      return { valid: true, matchedStep: step };
    }
  }
  return { valid: false, matchedStep: null };
}

function generateBackupCodes(): { plaintext: string[]; hashed: HashedSecret[] } {
  const plaintext: string[] = [];
  const hashed: HashedSecret[] = [];
  for (let i = 0; i < 6; i++) {
    const hex = crypto.randomBytes(4).toString('hex').toUpperCase();
    const formatted = `${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
    plaintext.push(formatted);
    hashed.push(hashSecret(formatted));
  }
  return { plaintext, hashed };
}

function verifyAndConsume2faCode(totp: TotpState, rawCode: string): boolean {
  if (!totp.enabled || !totp.secret) return false;
  const totpCheck = verifyTotpCode(totp.secret, rawCode, totp.lastUsedStep);
  if (totpCheck.valid && totpCheck.matchedStep !== null) {
    totp.lastUsedStep = totpCheck.matchedStep;
    return true;
  }

  // Fallback: single-use backup code (XXXX-XXXX)
  const normalized = rawCode.trim().toUpperCase();
  if (/^[A-F0-9]{4}-[A-F0-9]{4}$/.test(normalized)) {
    const idx = totp.backupCodes.findIndex((entry) =>
      verifySecretHash(normalized, entry.salt, entry.hash)
    );
    if (idx !== -1) {
      totp.backupCodes.splice(idx, 1);
      return true;
    }
  }
  return false;
}

function createSession(username: string, displayName: string, role: RoleId): string {
  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(token, {
    username,
    displayName,
    role,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return token;
}

function revokeUserSessions(username: string, keepToken?: string): void {
  for (const [token, session] of activeSessions.entries()) {
    if (session.username === username && token !== keepToken) {
      activeSessions.delete(token);
    }
  }
  for (const [challengeToken, challenge] of pending2faChallenges.entries()) {
    if (challenge.username === username) {
      pending2faChallenges.delete(challengeToken);
    }
  }
}

function extractBearerSession(req: express.Request): { token: string; session: SessionRecord } | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  const session = activeSessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    activeSessions.delete(token);
    return null;
  }
  return { token, session };
}

const MAX_RATE_LIMIT_ENTRIES = 10_000;
const MAX_PENDING_2FA_ENTRIES = 2_000;

function pruneEphemeralAuthMaps(): void {
  const now = Date.now();
  for (const [ip, entry] of failedAttemptsByIp.entries()) {
    if (now > entry.resetAt) failedAttemptsByIp.delete(ip);
  }
  for (const [token, challenge] of pending2faChallenges.entries()) {
    if (now > challenge.expiresAt) pending2faChallenges.delete(token);
  }
  for (const [token, session] of activeSessions.entries()) {
    if (now > session.expiresAt) activeSessions.delete(token);
  }
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = failedAttemptsByIp.get(ip);
  if (!entry) return false;
  if (now > entry.resetAt) {
    failedAttemptsByIp.delete(ip);
    return false;
  }
  return entry.count >= 10;
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  if (failedAttemptsByIp.size >= MAX_RATE_LIMIT_ENTRIES) {
    pruneEphemeralAuthMaps();
    if (failedAttemptsByIp.size >= MAX_RATE_LIMIT_ENTRIES) {
      const oldestKey = failedAttemptsByIp.keys().next().value;
      if (oldestKey) failedAttemptsByIp.delete(oldestKey);
    }
  }
  const entry = failedAttemptsByIp.get(ip);
  if (!entry || now > entry.resetAt) {
    failedAttemptsByIp.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
  } else {
    entry.count += 1;
  }
}

function clearFailedAttempts(ip: string): void {
  failedAttemptsByIp.delete(ip);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY === 'true') {
    app.set('trust proxy', 1);
  }

  // Baseline iframe-safe security headers (intentionally omits X-Frame-Options for preview framing)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=(self), microphone=(self), payment=()');
    if (req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store');
    }
    next();
  });

  app.use(express.json({ limit: '128kb' }));

  // Clean JSON error response for malformed JSON or oversized bodies on /api/*
  app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (!err) {
      next();
      return;
    }
    const status =
      typeof (err as { status?: unknown }).status === 'number'
        ? (err as { status: number }).status
        : 400;
    const isBodyParse = (err as { type?: string }).type === 'entity.parse.failed';
    const isTooLarge = (err as { type?: string }).type === 'entity.too.large' || status === 413;
    if (req.path.startsWith('/api/')) {
      res.status(isTooLarge ? 413 : isBodyParse ? 400 : status >= 400 && status < 600 ? status : 500).json({
        error: isTooLarge
          ? 'Request payload exceeds the 128 KB limit.'
          : isBodyParse
            ? 'Malformed JSON request body.'
            : 'Invalid request.',
      });
      return;
    }
    next(err);
  });

  const pruneTimer = setInterval(pruneEphemeralAuthMaps, 5 * 60 * 1000);
  if (typeof pruneTimer.unref === 'function') pruneTimer.unref();

  // 1. Auth Status Endpoint
  app.get('/api/admin-auth/status', (req, res) => {
    const envAdmin = getEnvAdminCredentials();
    const initialized = Boolean(envAdmin || claimedAdminUsername);
    const authCtx = extractBearerSession(req);
    const totpState = authCtx ? getTotpStateForUsername(authCtx.session.username) : null;

    res.json({
      initialized,
      envConfigured: Boolean(envAdmin),
      authenticated: Boolean(authCtx),
      user: authCtx
        ? {
            username: authCtx.session.username,
            displayName: authCtx.session.displayName,
            role: authCtx.session.role,
            envManaged: isEnvManagedUsername(authCtx.session.username),
            totpEnabled: Boolean(totpState?.enabled),
          }
        : null,
    });
  });

  // 2. First-Run One-Time Admin Setup (Atomically Locks Once Claimed or If Env Set)
  app.post('/api/admin-auth/setup', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Too many requests. Please wait 15 minutes and try again.',
      });
      return;
    }

    if (getEnvAdminCredentials() || claimedAdminUsername) {
      res.status(409).json({
        error: 'Admin account is already configured. Please sign in with your username and password.',
      });
      return;
    }

    const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    const rawDisplay =
      typeof req.body?.displayName === 'string' && req.body.displayName.trim().length >= 2
        ? req.body.displayName.trim().slice(0, 60)
        : 'Super Admin';

    if (!USERNAME_REGEX.test(rawUsername)) {
      res.status(400).json({
        error: 'Admin username must be 3–32 characters using letters, numbers, dots, dashes, or underscores.',
      });
      return;
    }
    if (rawPassword.length < 8 || rawPassword.length > 128) {
      res.status(400).json({ error: 'Admin password must be between 8 and 128 characters.' });
      return;
    }

    // Optional initial staff operator created atomically during first-time setup
    const rawInitialOp = req.body?.initialOperator;
    let validatedOp: {
      username: string;
      password: string;
      displayName: string;
      role: RoleId;
    } | null = null;

    if (rawInitialOp && typeof rawInitialOp === 'object') {
      const opUsername =
        typeof rawInitialOp.username === 'string'
          ? rawInitialOp.username.trim().toLowerCase()
          : '';
      const opPassword =
        typeof rawInitialOp.password === 'string' ? rawInitialOp.password : '';
      const opDisplay =
        typeof rawInitialOp.displayName === 'string' &&
        rawInitialOp.displayName.trim().length >= 2
          ? rawInitialOp.displayName.trim().slice(0, 60)
          : opUsername || 'Field Operator';
      const opRole = (
        typeof rawInitialOp.role === 'string' ? rawInitialOp.role : 'field_technician'
      ) as RoleId;

      if (!USERNAME_REGEX.test(opUsername)) {
        res.status(400).json({
          error: 'Operator username must be 3–32 characters using letters, numbers, dots, dashes, or underscores.',
        });
        return;
      }
      if (opUsername === rawUsername) {
        res.status(400).json({
          error: 'Operator username must be different from the Super Admin username.',
        });
        return;
      }
      if (opPassword.length < 8 || opPassword.length > 128) {
        res.status(400).json({
          error: 'Operator password must be between 8 and 128 characters.',
        });
        return;
      }
      if (!ALLOWED_ROLES.has(opRole)) {
        res.status(400).json({ error: 'Invalid operator role selected.' });
        return;
      }
      validatedOp = {
        username: opUsername,
        password: opPassword,
        displayName: opDisplay,
        role: opRole,
      };
    }

    const { salt, hash } = hashSecret(rawPassword);
    const recoveryKey = generateRecoveryKey();
    const recovery = hashSecret(recoveryKey);
    const nowIso = new Date().toISOString();

    claimedAdminUsername = rawUsername;
    operatorsByUsername.set(rawUsername, {
      username: rawUsername,
      displayName: rawDisplay,
      role: 'super_admin',
      salt,
      hash,
      recoverySalt: recovery.salt,
      recoveryHash: recovery.hash,
      totp: createEmptyTotpState(),
      active: true,
      createdAt: nowIso,
    });

    let initialOpPayload:
      | {
          username: string;
          displayName: string;
          role: RoleId;
          recoveryKey: string;
        }
      | undefined;

    if (validatedOp) {
      const opCreds = hashSecret(validatedOp.password);
      const opRecoveryKey = generateRecoveryKey();
      const opRecovery = hashSecret(opRecoveryKey);
      operatorsByUsername.set(validatedOp.username, {
        username: validatedOp.username,
        displayName: validatedOp.displayName,
        role: validatedOp.role,
        salt: opCreds.salt,
        hash: opCreds.hash,
        recoverySalt: opRecovery.salt,
        recoveryHash: opRecovery.hash,
        totp: createEmptyTotpState(),
        active: true,
        createdAt: nowIso,
      });
      initialOpPayload = {
        username: validatedOp.username,
        displayName: validatedOp.displayName,
        role: validatedOp.role,
        recoveryKey: opRecoveryKey,
      };
    }

    const token = createSession(rawUsername, rawDisplay, 'super_admin');
    res.status(201).json({
      token,
      recoveryKey,
      initialOperator: initialOpPayload,
      user: {
        username: rawUsername,
        displayName: rawDisplay,
        role: 'super_admin' as RoleId,
        envManaged: false,
        totpEnabled: false,
      },
    });
  });

  // 3. Username & Password Sign-In (Supports Optional 2FA Challenge Step)
  app.post('/api/admin-auth/login', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Too many failed sign-in attempts. Please wait 15 minutes and try again.',
      });
      return;
    }

    const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!rawUsername || !rawPassword || rawPassword.length > 128) {
      res.status(400).json({ error: 'Enter both username and password.' });
      return;
    }

    // Environment-configured admin credentials ALWAYS take precedence
    const envAdmin = getEnvAdminCredentials();
    if (envAdmin && safeEqualStrings(rawUsername, envAdmin.username)) {
      if (safeEqualStrings(rawPassword, envAdmin.password)) {
        clearFailedAttempts(clientIp);
        if (envAdminTotp.enabled) {
          if (pending2faChallenges.size >= MAX_PENDING_2FA_ENTRIES) {
            pruneEphemeralAuthMaps();
          }
          const challengeToken = crypto.randomBytes(32).toString('hex');
          pending2faChallenges.set(challengeToken, {
            username: envAdmin.username,
            displayName: 'Super Admin',
            role: 'super_admin',
            envManaged: true,
            expiresAt: Date.now() + CHALLENGE_2FA_TTL_MS,
            attempts: 0,
          });
          res.json({
            requires2fa: true,
            challengeToken,
            username: envAdmin.username,
            displayName: 'Super Admin',
          });
          return;
        }
        const token = createSession(envAdmin.username, 'Super Admin', 'super_admin');
        res.json({
          token,
          user: {
            username: envAdmin.username,
            displayName: 'Super Admin',
            role: 'super_admin' as RoleId,
            envManaged: true,
            totpEnabled: false,
          },
        });
        return;
      }
      recordFailedAttempt(clientIp);
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    const operator = operatorsByUsername.get(rawUsername);
    if (!operator || !operator.active) {
      recordFailedAttempt(clientIp);
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    const valid = verifySecretHash(rawPassword, operator.salt, operator.hash);
    if (!valid) {
      recordFailedAttempt(clientIp);
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    clearFailedAttempts(clientIp);

    if (operator.totp.enabled) {
      if (pending2faChallenges.size >= MAX_PENDING_2FA_ENTRIES) {
        pruneEphemeralAuthMaps();
      }
      const challengeToken = crypto.randomBytes(32).toString('hex');
      pending2faChallenges.set(challengeToken, {
        username: operator.username,
        displayName: operator.displayName,
        role: operator.role,
        envManaged: false,
        expiresAt: Date.now() + CHALLENGE_2FA_TTL_MS,
        attempts: 0,
      });
      res.json({
        requires2fa: true,
        challengeToken,
        username: operator.username,
        displayName: operator.displayName,
      });
      return;
    }

    const token = createSession(operator.username, operator.displayName, operator.role);
    res.json({
      token,
      user: {
        username: operator.username,
        displayName: operator.displayName,
        role: operator.role,
        envManaged: false,
        totpEnabled: false,
      },
    });
  });

  // 3b. Complete 2FA Authenticator Verification Step
  app.post('/api/admin-auth/login/verify-2fa', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Too many failed verification attempts. Please wait 15 minutes and try again.',
      });
      return;
    }

    const challengeToken = typeof req.body?.challengeToken === 'string' ? req.body.challengeToken.trim() : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';

    if (!challengeToken || !code || code.length > 32) {
      res.status(400).json({ error: 'Enter your 6-digit authenticator code or a backup code.' });
      return;
    }

    const challenge = pending2faChallenges.get(challengeToken);
    if (!challenge || Date.now() > challenge.expiresAt) {
      pending2faChallenges.delete(challengeToken);
      res.status(401).json({ error: '2FA sign-in session expired. Please enter your username and password again.' });
      return;
    }

    const totp = getTotpStateForUsername(challenge.username);
    if (!totp || !totp.enabled) {
      pending2faChallenges.delete(challengeToken);
      res.status(400).json({ error: 'Two-factor authentication is not active on this account.' });
      return;
    }

    const verified = verifyAndConsume2faCode(totp, code);
    if (!verified) {
      challenge.attempts += 1;
      recordFailedAttempt(clientIp);
      if (challenge.attempts >= 5) {
        pending2faChallenges.delete(challengeToken);
        res.status(401).json({
          error: 'Too many incorrect authenticator codes. Please sign in with your password again.',
        });
        return;
      }
      res.status(401).json({ error: 'Invalid authenticator code or backup code.' });
      return;
    }

    pending2faChallenges.delete(challengeToken);
    clearFailedAttempts(clientIp);
    const token = createSession(challenge.username, challenge.displayName, challenge.role);
    res.json({
      token,
      user: {
        username: challenge.username,
        displayName: challenge.displayName,
        role: challenge.role,
        envManaged: challenge.envManaged,
        totpEnabled: true,
      },
    });
  });

  // 4. Logout (Revoke Server Session Token)
  app.post('/api/admin-auth/logout', (req, res) => {
    const authCtx = extractBearerSession(req);
    if (authCtx) {
      activeSessions.delete(authCtx.token);
    }
    res.json({ ok: true });
  });

  // 5. Self-Service Change Password (Any Signed-In User)
  app.post('/api/admin-auth/change-password', (req, res) => {
    const authCtx = extractBearerSession(req);
    if (!authCtx) {
      res.status(401).json({ error: 'Sign in first to change your password.' });
      return;
    }

    if (isEnvManagedUsername(authCtx.session.username)) {
      res.status(400).json({
        error:
          'This admin account is managed by server environment secrets (ADMIN_PASSWORD). Update ADMIN_PASSWORD in Settings -> Secrets to change it.',
      });
      return;
    }

    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!currentPassword || currentPassword.length > 128) {
      res.status(400).json({ error: 'Enter your current password.' });
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
      return;
    }
    if (safeEqualStrings(currentPassword, newPassword)) {
      res.status(400).json({ error: 'New password must be different from your current password.' });
      return;
    }

    const operator = operatorsByUsername.get(authCtx.session.username);
    if (!operator || !operator.active) {
      res.status(404).json({ error: 'Account record not found.' });
      return;
    }

    if (!verifySecretHash(currentPassword, operator.salt, operator.hash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    const { salt, hash } = hashSecret(newPassword);
    operator.salt = salt;
    operator.hash = hash;
    revokeUserSessions(operator.username, authCtx.token);

    res.json({ ok: true });
  });

  // 5b. Begin 2FA Authenticator Setup (Generates TOTP Secret + Scannable QR Code)
  app.post('/api/admin-auth/2fa/setup', async (req, res) => {
    const authCtx = extractBearerSession(req);
    if (!authCtx) {
      res.status(401).json({ error: 'Sign in first to set up Two-Factor Authentication.' });
      return;
    }

    const totp = getTotpStateForUsername(authCtx.session.username);
    if (!totp) {
      res.status(404).json({ error: 'Account record not found.' });
      return;
    }

    const secret = generateTotpSecret();
    totp.pendingSecret = secret;
    const label = encodeURIComponent(`${TOTP_ISSUER}:${authCtx.session.username}`);
    const issuer = encodeURIComponent(TOTP_ISSUER);
    const otpauthUri = `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;

    try {
      const qrDataUrl = await QRCode.toDataURL(otpauthUri, {
        width: 220,
        margin: 2,
        color: { dark: '#0f172a', light: '#ffffff' },
      });
      res.json({
        secret,
        otpauthUri,
        qrDataUrl,
        issuer: TOTP_ISSUER,
        accountName: authCtx.session.username,
      });
    } catch {
      res.status(500).json({ error: 'Could not generate authenticator QR code.' });
    }
  });

  // 5c. Verify 6-Digit Code & Enable 2FA Authenticator
  app.post('/api/admin-auth/2fa/enable', (req, res) => {
    const authCtx = extractBearerSession(req);
    if (!authCtx) {
      res.status(401).json({ error: 'Sign in first to enable Two-Factor Authentication.' });
      return;
    }

    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const totp = getTotpStateForUsername(authCtx.session.username);
    if (!totp || !totp.pendingSecret) {
      res.status(400).json({ error: 'Start 2FA setup first to generate a QR code.' });
      return;
    }

    const check = verifyTotpCode(totp.pendingSecret, code, null);
    if (!check.valid || check.matchedStep === null) {
      res.status(401).json({
        error: 'Code did not match. Check your phone clock and enter the current 6-digit code.',
      });
      return;
    }

    const { plaintext, hashed } = generateBackupCodes();
    totp.secret = totp.pendingSecret;
    totp.pendingSecret = null;
    totp.enabled = true;
    totp.lastUsedStep = check.matchedStep;
    totp.backupCodes = hashed;

    res.json({
      ok: true,
      totpEnabled: true,
      backupCodes: plaintext,
    });
  });

  // 5d. Disable 2FA Authenticator (Requires Password + Valid 2FA/Backup Code)
  app.post('/api/admin-auth/2fa/disable', (req, res) => {
    const authCtx = extractBearerSession(req);
    if (!authCtx) {
      res.status(401).json({ error: 'Sign in first to disable Two-Factor Authentication.' });
      return;
    }

    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';

    if (!currentPassword || !code) {
      res.status(400).json({ error: 'Enter your current password and a valid 6-digit code or backup code.' });
      return;
    }

    const envAdmin = getEnvAdminCredentials();
    if (envAdmin && safeEqualStrings(authCtx.session.username, envAdmin.username)) {
      if (!safeEqualStrings(currentPassword, envAdmin.password)) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }
      if (!verifyAndConsume2faCode(envAdminTotp, code)) {
        res.status(401).json({ error: 'Invalid authenticator code or backup code.' });
        return;
      }
      envAdminTotp.enabled = false;
      envAdminTotp.secret = null;
      envAdminTotp.pendingSecret = null;
      envAdminTotp.lastUsedStep = null;
      envAdminTotp.backupCodes = [];
      res.json({ ok: true, totpEnabled: false });
      return;
    }

    const operator = operatorsByUsername.get(authCtx.session.username);
    if (!operator || !operator.active) {
      res.status(404).json({ error: 'Account record not found.' });
      return;
    }

    if (!verifySecretHash(currentPassword, operator.salt, operator.hash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    if (!verifyAndConsume2faCode(operator.totp, code)) {
      res.status(401).json({ error: 'Invalid authenticator code or backup code.' });
      return;
    }

    operator.totp = createEmptyTotpState();
    res.json({ ok: true, totpEnabled: false });
  });

  // 6. Regenerate Personal One-Time Recovery Key (Any Signed-In Local User)
  app.post('/api/admin-auth/recovery-key/regenerate', (req, res) => {
    const authCtx = extractBearerSession(req);
    if (!authCtx) {
      res.status(401).json({ error: 'Sign in first to generate a recovery key.' });
      return;
    }

    if (isEnvManagedUsername(authCtx.session.username)) {
      res.status(400).json({
        error:
          'Environment-managed admin accounts recover via Settings -> Secrets (ADMIN_PASSWORD) rather than recovery keys.',
      });
      return;
    }

    const operator = operatorsByUsername.get(authCtx.session.username);
    if (!operator || !operator.active) {
      res.status(404).json({ error: 'Account record not found.' });
      return;
    }

    const recoveryKey = generateRecoveryKey();
    const recovery = hashSecret(recoveryKey);
    operator.recoverySalt = recovery.salt;
    operator.recoveryHash = recovery.hash;

    res.json({
      ok: true,
      username: operator.username,
      recoveryKey,
    });
  });

  // 7. Forgot Password Reset via Single-Use Recovery Key (Rate-Limited)
  app.post('/api/admin-auth/forgot-password', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Too many failed recovery attempts. Please wait 15 minutes and try again.',
      });
      return;
    }

    const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const rawRecoveryKey =
      typeof req.body?.recoveryKey === 'string' ? normalizeRecoveryKey(req.body.recoveryKey) : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!USERNAME_REGEX.test(rawUsername) || !rawRecoveryKey || rawRecoveryKey.length > 64) {
      res.status(400).json({ error: 'Enter a valid username and recovery key.' });
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
      return;
    }

    if (isEnvManagedUsername(rawUsername)) {
      res.status(400).json({
        error:
          'This admin account uses server environment secrets (ADMIN_PASSWORD). Update ADMIN_PASSWORD in Settings -> Secrets to reset it.',
      });
      return;
    }

    const operator = operatorsByUsername.get(rawUsername);
    if (
      !operator ||
      !operator.active ||
      !verifySecretHash(rawRecoveryKey, operator.recoverySalt, operator.recoveryHash)
    ) {
      recordFailedAttempt(clientIp);
      res.status(401).json({ error: 'Invalid username or recovery key.' });
      return;
    }

    clearFailedAttempts(clientIp);
    const { salt, hash } = hashSecret(newPassword);
    const nextRecoveryKey = generateRecoveryKey();
    const nextRecovery = hashSecret(nextRecoveryKey);

    operator.salt = salt;
    operator.hash = hash;
    operator.recoverySalt = nextRecovery.salt;
    operator.recoveryHash = nextRecovery.hash;

    revokeUserSessions(operator.username);

    res.json({
      ok: true,
      username: operator.username,
      recoveryKey: nextRecoveryKey,
    });
  });

  // 7b. Reset Super Admin Username & Password via Verified Workspace Owner Google Account
  app.post('/api/admin-auth/reset-superadmin', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Too many failed reset attempts. Please wait 15 minutes and try again.',
      });
      return;
    }

    const firebaseIdToken =
      typeof req.body?.firebaseIdToken === 'string' ? req.body.firebaseIdToken.trim() : '';
    const rawUsername =
      typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    const rawDisplay =
      typeof req.body?.displayName === 'string' && req.body.displayName.trim().length >= 2
        ? req.body.displayName.trim().slice(0, 60)
        : 'Super Admin';

    if (!firebaseIdToken || firebaseIdToken.length > 8192) {
      res.status(400).json({ error: 'Verify with the workspace owner Google account first.' });
      return;
    }
    if (!USERNAME_REGEX.test(rawUsername)) {
      res.status(400).json({
        error: 'New Super Admin username must be 3–32 characters using letters, numbers, dots, dashes, or underscores.',
      });
      return;
    }
    if (rawPassword.length < 8 || rawPassword.length > 128) {
      res.status(400).json({ error: 'New Super Admin password must be between 8 and 128 characters.' });
      return;
    }

    const verification = await verifyOwnerFirebaseToken(firebaseIdToken);
    if (!verification.ok) {
      if (verification.reason === 'unavailable') {
        res.status(503).json({
          error: 'Could not reach Google verification right now. Please try again in a moment.',
        });
        return;
      }
      recordFailedAttempt(clientIp);
      if (verification.reason === 'not_owner') {
        res.status(403).json({
          error: 'Only the verified workspace owner Google account can reset Super Admin credentials.',
        });
        return;
      }
      res.status(401).json({
        error: 'Google verification expired or invalid. Please sign in with Google again.',
      });
      return;
    }

    // Preserve precedence of environment-managed ADMIN_PASSWORD for its configured username
    const envAdmin = getEnvAdminCredentials();
    if (envAdmin && safeEqualStrings(rawUsername, envAdmin.username)) {
      res.status(400).json({
        error: `Username "${envAdmin.username}" is reserved by Settings -> Secrets (ADMIN_PASSWORD). Choose a new Super Admin username (for example, "superadmin") or update ADMIN_PASSWORD in Settings -> Secrets.`,
      });
      return;
    }

    clearFailedAttempts(clientIp);

    if (claimedAdminUsername && claimedAdminUsername !== rawUsername) {
      operatorsByUsername.delete(claimedAdminUsername);
      revokeUserSessions(claimedAdminUsername);
    }

    const { salt, hash } = hashSecret(rawPassword);
    const recoveryKey = generateRecoveryKey();
    const recovery = hashSecret(recoveryKey);

    claimedAdminUsername = rawUsername;
    operatorsByUsername.set(rawUsername, {
      username: rawUsername,
      displayName: rawDisplay,
      role: 'super_admin',
      salt,
      hash,
      recoverySalt: recovery.salt,
      recoveryHash: recovery.hash,
      totp: createEmptyTotpState(),
      active: true,
      createdAt: new Date().toISOString(),
    });

    revokeUserSessions(rawUsername);
    const token = createSession(rawUsername, rawDisplay, 'super_admin');

    res.json({
      ok: true,
      token,
      recoveryKey,
      user: {
        username: rawUsername,
        displayName: rawDisplay,
        role: 'super_admin' as RoleId,
        envManaged: false,
        totpEnabled: false,
      },
    });
  });

  // 8. List Local Login Accounts (Super Admin Only)
  app.get('/api/admin-auth/operators', (req, res) => {
    const authCtx = extractBearerSession(req);
    if (!authCtx || authCtx.session.role !== 'super_admin') {
      res.status(403).json({ error: 'Super Admin sign-in required.' });
      return;
    }

    const list = Array.from(operatorsByUsername.values()).map((op) => ({
      username: op.username,
      displayName: op.displayName,
      role: op.role,
      active: op.active,
      totpEnabled: op.totp.enabled,
      createdAt: op.createdAt,
    }));
    res.json({ operators: list });
  });

  // 9. Create or Update Local Operator Login (Super Admin Only)
  app.post('/api/admin-auth/operators', (req, res) => {
    const authCtx = extractBearerSession(req);
    if (!authCtx || authCtx.session.role !== 'super_admin') {
      res.status(403).json({ error: 'Super Admin sign-in required.' });
      return;
    }

    const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    const rawDisplay =
      typeof req.body?.displayName === 'string' && req.body.displayName.trim().length >= 2
        ? req.body.displayName.trim().slice(0, 60)
        : rawUsername;
    const rawRole = typeof req.body?.role === 'string' ? (req.body.role as RoleId) : 'viewer';

    if (!USERNAME_REGEX.test(rawUsername)) {
      res.status(400).json({
        error: 'Username must be 3–32 characters using letters, numbers, dots, dashes, or underscores.',
      });
      return;
    }
    if (isEnvManagedUsername(rawUsername)) {
      res.status(400).json({
        error: 'That username is reserved by the environment-managed Super Admin account.',
      });
      return;
    }
    if (rawPassword.length < 8 || rawPassword.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }
    if (!ALLOWED_ROLES.has(rawRole)) {
      res.status(400).json({ error: 'Invalid role selected.' });
      return;
    }

    const { salt, hash } = hashSecret(rawPassword);
    const recoveryKey = generateRecoveryKey();
    const recovery = hashSecret(recoveryKey);

    const record: StoredOperator = {
      username: rawUsername,
      displayName: rawDisplay,
      role: rawRole,
      salt,
      hash,
      recoverySalt: recovery.salt,
      recoveryHash: recovery.hash,
      totp: createEmptyTotpState(),
      active: true,
      createdAt: new Date().toISOString(),
    };
    operatorsByUsername.set(rawUsername, record);
    revokeUserSessions(rawUsername, rawUsername === authCtx.session.username ? authCtx.token : undefined);

    res.status(201).json({
      recoveryKey,
      operator: {
        username: record.username,
        displayName: record.displayName,
        role: record.role,
        active: record.active,
        totpEnabled: false,
        createdAt: record.createdAt,
      },
    });
  });

  // 10. Super Admin Reset Forgotten Staff Operator Password
  app.post('/api/admin-auth/operators/:username/reset-password', (req, res) => {
    const authCtx = extractBearerSession(req);
    if (!authCtx || authCtx.session.role !== 'super_admin') {
      res.status(403).json({ error: 'Super Admin sign-in required.' });
      return;
    }

    const target = String(req.params.username || '').trim().toLowerCase();
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!USERNAME_REGEX.test(target)) {
      res.status(400).json({ error: 'Invalid operator username.' });
      return;
    }
    if (isEnvManagedUsername(target)) {
      res.status(400).json({
        error: 'Cannot reset an environment-managed admin account here. Update ADMIN_PASSWORD in Settings -> Secrets.',
      });
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
      return;
    }

    const operator = operatorsByUsername.get(target);
    if (!operator) {
      res.status(404).json({ error: 'Operator account not found.' });
      return;
    }

    const { salt, hash } = hashSecret(newPassword);
    const recoveryKey = generateRecoveryKey();
    const recovery = hashSecret(recoveryKey);

    operator.salt = salt;
    operator.hash = hash;
    operator.recoverySalt = recovery.salt;
    operator.recoveryHash = recovery.hash;

    revokeUserSessions(target, target === authCtx.session.username ? authCtx.token : undefined);

    res.json({
      ok: true,
      username: target,
      recoveryKey,
    });
  });

  // 10b. Super Admin Disable/Reset 2FA for Locked-Out Staff Operator
  app.post('/api/admin-auth/operators/:username/reset-2fa', (req, res) => {
    const authCtx = extractBearerSession(req);
    if (!authCtx || authCtx.session.role !== 'super_admin') {
      res.status(403).json({ error: 'Super Admin sign-in required.' });
      return;
    }

    const target = String(req.params.username || '').trim().toLowerCase();
    if (!USERNAME_REGEX.test(target)) {
      res.status(400).json({ error: 'Invalid operator username.' });
      return;
    }

    const operator = operatorsByUsername.get(target);
    if (!operator) {
      res.status(404).json({ error: 'Operator account not found.' });
      return;
    }

    operator.totp = createEmptyTotpState();
    revokeUserSessions(target, target === authCtx.session.username ? authCtx.token : undefined);

    res.json({ ok: true, username: target });
  });

  // 11. Delete Local Operator Login (Super Admin Only, cannot delete self)
  app.delete('/api/admin-auth/operators/:username', (req, res) => {
    const authCtx = extractBearerSession(req);
    if (!authCtx || authCtx.session.role !== 'super_admin') {
      res.status(403).json({ error: 'Super Admin sign-in required.' });
      return;
    }
    const target = String(req.params.username || '').trim().toLowerCase();
    if (!USERNAME_REGEX.test(target) || target === authCtx.session.username) {
      res.status(400).json({ error: 'Cannot remove the currently signed-in admin account.' });
      return;
    }
    operatorsByUsername.delete(target);
    revokeUserSessions(target);
    res.json({ ok: true });
  });

  // 12. Notification Gateway Status (Boolean flags only — never exposes secrets)
  app.get('/api/notifications/status', (_req, res) => {
    const cfg = getNotificationGatewayConfig();
    res.json({
      smsConfigured: cfg.smsConfigured,
      smsProvider: cfg.smsProvider,
      whatsappConfigured: cfg.whatsappConfigured,
      whatsappProvider: cfg.whatsappProvider,
      geminiConfigured: cfg.geminiConfigured,
    });
  });

  // 13. SMS API Dispatch Proxy (Twilio or Custom HTTPS Gateway)
  app.post('/api/notifications/sms/send', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to dispatch SMS notifications.' });
      return;
    }

    const to = typeof req.body?.to === 'string' ? req.body.to.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!/^\+?[0-9][0-9\s-]{6,18}$/.test(to)) {
      res.status(400).json({ error: 'Enter a valid recipient phone number (for example, +9779841000142).' });
      return;
    }
    if (!message || message.length > 1000) {
      res.status(400).json({ error: 'SMS message must be between 1 and 1000 characters.' });
      return;
    }

    const cleanTo = to.replace(/[\s-]+/g, '');
    const cfg = getNotificationGatewayConfig();
    if (!cfg.smsConfigured) {
      res.status(503).json({
        configured: false,
        error:
          'SMS gateway is not configured on the server yet. Add TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_SMS_FROM — or SMS_API_URL and SMS_API_KEY — in Settings -> Secrets.',
      });
      return;
    }

    try {
      if (cfg.twilioReady) {
        const authBasic = Buffer.from(`${cfg.twilioSid}:${cfg.twilioToken}`).toString('base64');
        const body = new URLSearchParams({
          To: cleanTo,
          From: cfg.twilioFrom,
          Body: message,
        });
        const upstream = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(cfg.twilioSid)}/Messages.json`,
          {
            method: 'POST',
            headers: {
              Authorization: `Basic ${authBasic}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body,
            signal: AbortSignal.timeout(12_000),
          }
        );
        const raw = (await upstream.json().catch(() => ({}))) as { sid?: string; message?: string };
        if (!upstream.ok) {
          res.status(upstream.status >= 400 ? upstream.status : 502).json({
            error: raw.message || 'Twilio SMS API rejected the request.',
          });
          return;
        }
        res.json({ ok: true, provider: 'Twilio SMS API', messageId: raw.sid || 'sent' });
        return;
      }

      const upstream = await fetch(cfg.smsUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.smsKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: cleanTo,
          from: cfg.smsSender,
          message,
          text: message,
        }),
        signal: AbortSignal.timeout(12_000),
      });
      if (!upstream.ok) {
        const errText = await upstream.text().catch(() => '');
        res.status(upstream.status >= 400 ? upstream.status : 502).json({
          error: errText.slice(0, 240) || 'Custom SMS API gateway returned an error.',
        });
        return;
      }
      res.json({ ok: true, provider: cfg.smsProvider, messageId: `sms-${Date.now()}` });
    } catch {
      res.status(502).json({ error: 'Could not reach the configured SMS API gateway.' });
    }
  });

  // 14. WhatsApp Business Cloud API / Custom HTTPS Proxy
  app.post('/api/notifications/whatsapp/send', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to send WhatsApp notifications.' });
      return;
    }

    const to = typeof req.body?.to === 'string' ? req.body.to.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const digitsOnly = to.replace(/[^0-9]/g, '');
    if (digitsOnly.length < 7 || digitsOnly.length > 16) {
      res.status(400).json({ error: 'Enter a valid WhatsApp number with country code (for example, 9779841000142).' });
      return;
    }
    if (!message || message.length > 2000) {
      res.status(400).json({ error: 'WhatsApp message must be between 1 and 2000 characters.' });
      return;
    }

    const cfg = getNotificationGatewayConfig();
    if (!cfg.whatsappConfigured) {
      res.status(503).json({
        configured: false,
        error:
          'WhatsApp Business API is not configured yet. Add WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN (or WHATSAPP_API_URL) in Settings -> Secrets. You can still use the WhatsApp Web Click-to-Send button below immediately.',
      });
      return;
    }

    try {
      if (cfg.metaWaReady) {
        const upstream = await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.waPhoneId)}/messages`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${cfg.waToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: digitsOnly,
              type: 'text',
              text: { body: message },
            }),
            signal: AbortSignal.timeout(12_000),
          }
        );
        const raw = (await upstream.json().catch(() => ({}))) as {
          messages?: Array<{ id?: string }>;
          error?: { message?: string };
        };
        if (!upstream.ok) {
          res.status(upstream.status >= 400 ? upstream.status : 502).json({
            error: raw.error?.message || 'Meta WhatsApp Cloud API rejected the message.',
          });
          return;
        }
        res.json({
          ok: true,
          provider: 'Meta WhatsApp Cloud API',
          messageId: raw.messages?.[0]?.id || 'sent',
        });
        return;
      }

      const upstream = await fetch(cfg.waUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.waToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ to: digitsOnly, message }),
        signal: AbortSignal.timeout(12_000),
      });
      if (!upstream.ok) {
        const errText = await upstream.text().catch(() => '');
        res.status(upstream.status >= 400 ? upstream.status : 502).json({
          error: errText.slice(0, 240) || 'Custom WhatsApp gateway returned an error.',
        });
        return;
      }
      res.json({ ok: true, provider: cfg.whatsappProvider, messageId: `wa-${Date.now()}` });
    } catch {
      res.status(502).json({ error: 'Could not reach the configured WhatsApp gateway.' });
    }
  });

  // 15. Voice Command AI Assistant (Gemini Interactions API, server-side only)
  app.post('/api/ai/voice-command', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to use the Voice Command AI Assistant.' });
      return;
    }

    const transcript = typeof req.body?.transcript === 'string' ? req.body.transcript.trim() : '';
    if (!transcript || transcript.length > 2000) {
      res.status(400).json({ error: 'Speak or type a command (up to 2000 characters).' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured yet on the server. Add it in Settings -> Secrets to enable the Voice Command AI Assistant.',
      });
      return;
    }

    const activeDevice = req.body?.activeDevice ?? {};
    const fleetSummary = req.body?.fleetSummary ?? {};
    const ispSummary = req.body?.ispSummary ?? {};
    const roleLabel = typeof req.body?.roleLabel === 'string' ? req.body.roleLabel : 'Operator';

    const validTabs = [
      'dashboard', 'isp-launch', 'network-pipeline', 'iptv', 'api-reference', 'docker-deploy', 'help-center',
      'tr069-acs', 'ip-phone-branch', 'employee-chat', 'cctv-ftp', 'blueprint-pdf', 'install-video',
      'noc', 'subscribers', 'ipam', 'tools', 'tickets',
      'backup', 'notifications', 'voice-ai', 'resellers',
      'simple', 'overview', 'bng', 'nat', 'mikrotik-split',
      'firewall', 'vlans', 'onts', 'profiles', 'ports', 'cli', 'admin', 'manual',
    ];

    const systemInstruction = [
      'You are the built-in ISP operations voice assistant for OptiRoute Console (multi-brand OLT, Switch, BNG, NAT/CGNAT, MikroTik, Huawei, ZTE, FiberHome, BDCOM, VSOL, Juniper, Cisco, Nokia, Ubiquiti).',
      'Respond concisely and accurately in plain English. Always tailor CLI commands to the requested vendor/brand (or active device brand when unspecified).',
      'Supported targetTab values: ' + validTabs.join(', '),
      'Pick intent carefully:',
      '- "navigate" when user asks to open/go to a screen.',
      '- "cli_script" when user asks for router/OLT/switch/firewall/RADIUS CLI commands.',
      '- "notification_draft" when user asks to draft an SMS, WhatsApp, or Email message.',
      '- "ticket_draft" when user asks to log/create a fault/outage ticket.',
      '- "diagnose" when user asks about optical power, OTDR, LOS, or troubleshooting.',
      '- "answer" for general questions or summaries.',
      'Keep spokenReply under 3 crisp sentences suitable for text-to-speech.',
    ].join('\n');

    const promptInput = JSON.stringify({
      userCommand: transcript,
      roleLabel,
      activeDevice,
      fleetSummary,
      ispSummary,
    });

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: promptInput,
        system_instruction: systemInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              spokenReply: { type: 'string' },
              intent: {
                type: 'string',
                enum: ['navigate', 'cli_script', 'ticket_draft', 'notification_draft', 'diagnose', 'answer'],
              },
              targetTab: { type: 'string' },
              cliVendor: { type: 'string' },
              cliCommands: {
                type: 'array',
                items: { type: 'string' },
              },
              notificationDraft: {
                type: 'object',
                properties: {
                  channel: { type: 'string', enum: ['sms', 'whatsapp', 'email'] },
                  subject: { type: 'string' },
                  body: { type: 'string' },
                },
                required: ['channel', 'subject', 'body'],
              },
              ticketDraft: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  severity: { type: 'string', enum: ['Critical', 'High', 'Medium', 'Low'] },
                  category: { type: 'string' },
                  description: { type: 'string' },
                },
                required: ['title', 'severity', 'category', 'description'],
              },
            },
            required: ['spokenReply', 'intent'],
          },
        },
      });

      const rawText = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      res.json({
        spokenReply: typeof parsed.spokenReply === 'string' ? parsed.spokenReply : 'Command processed.',
        intent: typeof parsed.intent === 'string' ? parsed.intent : 'answer',
        targetTab: typeof parsed.targetTab === 'string' && validTabs.includes(parsed.targetTab) ? parsed.targetTab : undefined,
        cliVendor: typeof parsed.cliVendor === 'string' ? parsed.cliVendor : undefined,
        cliCommands: Array.isArray(parsed.cliCommands)
          ? parsed.cliCommands.filter((c): c is string => typeof c === 'string').slice(0, 60)
          : undefined,
        notificationDraft:
          parsed.notificationDraft && typeof parsed.notificationDraft === 'object'
            ? parsed.notificationDraft
            : undefined,
        ticketDraft:
          parsed.ticketDraft && typeof parsed.ticketDraft === 'object'
            ? parsed.ticketDraft
            : undefined,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
        res.status(403).json({
          error: 'Gemini API key rejected. Please check GEMINI_API_KEY in Settings -> Secrets.',
        });
        return;
      }
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Gemini API rate limit reached. Please retry in a few moments or check quota in Settings -> Secrets.',
        });
        return;
      }
      res.status(502).json({
        error: 'Voice AI request failed. Please try again shortly.',
      });
    }
  });

  // 14. Nepal Payment Gateways (eSewa ePay v2, Khalti ePayment v2, Fonepay, IME Pay, ConnectIPS)
  // All private keys stay strictly in server-side process.env; never returned to the browser.
  function getNepalPaymentConfig() {
    const esewaMode = process.env.ESEWA_MODE?.trim().toLowerCase() === 'live' ? 'live' : 'sandbox';
    const esewaProductCode = process.env.ESEWA_PRODUCT_CODE?.trim() || '';
    const esewaSecretKey = process.env.ESEWA_SECRET_KEY?.trim() || '';

    const khaltiMode = process.env.KHALTI_MODE?.trim().toLowerCase() === 'live' ? 'live' : 'sandbox';
    const khaltiSecretKey = process.env.KHALTI_SECRET_KEY?.trim() || '';

    const fonepayMode = process.env.FONEPAY_MODE?.trim().toLowerCase() === 'live' ? 'live' : 'sandbox';
    const fonepayMerchantCode = process.env.FONEPAY_MERCHANT_CODE?.trim() || '';
    const fonepaySecretKey = process.env.FONEPAY_SECRET_KEY?.trim() || '';

    const imeMerchantCode = process.env.IMEPAY_MERCHANT_CODE?.trim() || '';
    const imeApiUser = process.env.IMEPAY_API_USER?.trim() || '';
    const imeApiPassword = process.env.IMEPAY_API_PASSWORD?.trim() || '';
    const imeModule = process.env.IMEPAY_MODULE?.trim() || '';

    const connectipsMerchantId = process.env.CONNECTIPS_MERCHANT_ID?.trim() || '';
    const connectipsAppId = process.env.CONNECTIPS_APP_ID?.trim() || '';
    const connectipsAppPassword = process.env.CONNECTIPS_APP_PASSWORD?.trim() || '';

    return {
      esewa: {
        configured: Boolean(esewaProductCode && esewaSecretKey),
        mode: esewaMode,
        productCode: esewaProductCode,
        secretKey: esewaSecretKey,
      },
      khalti: {
        configured: Boolean(khaltiSecretKey),
        mode: khaltiMode,
        secretKey: khaltiSecretKey,
      },
      fonepay: {
        configured: Boolean(fonepayMerchantCode && fonepaySecretKey),
        mode: fonepayMode,
        merchantCode: fonepayMerchantCode,
        secretKey: fonepaySecretKey,
      },
      imepay: {
        configured: Boolean(imeMerchantCode && imeApiUser && imeApiPassword && imeModule),
      },
      connectips: {
        configured: Boolean(connectipsMerchantId && connectipsAppId && connectipsAppPassword),
      },
    };
  }

  function resolveSafeCallbackUrl(req: express.Request, candidate: unknown, fallbackPath: string): string {
    const appUrlEnv = process.env.APP_URL?.trim();
    const trustProxy = process.env.TRUST_PROXY === 'true';
    const rawHost =
      trustProxy && typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host'].split(',')[0].trim()
        : typeof req.headers.host === 'string'
          ? req.headers.host.trim()
          : '';
    const safeHost = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(rawHost) ? rawHost : `localhost:${PORT}`;
    const rawProto =
      trustProxy && typeof req.headers['x-forwarded-proto'] === 'string'
        ? req.headers['x-forwarded-proto'].split(',')[0].trim().toLowerCase()
        : 'http';
    const safeProto = rawProto === 'https' ? 'https' : 'http';
    const baseOrigin =
      appUrlEnv && /^https?:\/\//i.test(appUrlEnv)
        ? appUrlEnv.replace(/\/+$/, '')
        : `${safeProto}://${safeHost}`;

    let baseParsed: URL;
    try {
      baseParsed = new URL(baseOrigin);
    } catch {
      baseParsed = new URL(`http://localhost:${PORT}`);
    }

    if (typeof candidate === 'string' && candidate.trim()) {
      const trimmed = candidate.trim();
      // Reject protocol-relative (//evil.com) and backslash (/\evil.com) redirect tricks
      if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.startsWith('/\\')) {
        try {
          const resolved = new URL(trimmed, baseParsed.origin);
          if (resolved.origin === baseParsed.origin) {
            return resolved.toString();
          }
        } catch {
          // Fall through to safe default
        }
      } else {
        try {
          const parsed = new URL(trimmed);
          if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && parsed.origin === baseParsed.origin) {
            return parsed.toString();
          }
        } catch {
          // Fall through to safe default
        }
      }
    }
    return `${baseParsed.origin}${fallbackPath}`;
  }

  app.get('/api/payments/nepal/status', (req, res) => {
    const cfg = getNepalPaymentConfig();
    const callbackBase = resolveSafeCallbackUrl(req, null, '');
    res.json({
      esewa: {
        configured: cfg.esewa.configured,
        mode: cfg.esewa.mode,
        envVars: ['ESEWA_MODE', 'ESEWA_PRODUCT_CODE', 'ESEWA_SECRET_KEY'],
      },
      khalti: {
        configured: cfg.khalti.configured,
        mode: cfg.khalti.mode,
        envVars: ['KHALTI_MODE', 'KHALTI_SECRET_KEY'],
      },
      fonepay: {
        configured: cfg.fonepay.configured,
        mode: cfg.fonepay.mode,
        envVars: ['FONEPAY_MODE', 'FONEPAY_MERCHANT_CODE', 'FONEPAY_SECRET_KEY'],
      },
      imepay: {
        configured: cfg.imepay.configured,
        mode: 'env',
        envVars: ['IMEPAY_MERCHANT_CODE', 'IMEPAY_API_USER', 'IMEPAY_API_PASSWORD', 'IMEPAY_MODULE'],
      },
      connectips: {
        configured: cfg.connectips.configured,
        mode: 'env',
        envVars: ['CONNECTIPS_MERCHANT_ID', 'CONNECTIPS_APP_ID', 'CONNECTIPS_APP_PASSWORD'],
      },
      callbackBase,
    });
  });

  app.post('/api/payments/nepal/esewa/initiate', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to initiate an eSewa payment.' });
      return;
    }

    const cfg = getNepalPaymentConfig().esewa;
    if (!cfg.configured) {
      res.status(503).json({
        configured: false,
        error: 'eSewa is not configured yet. Add ESEWA_PRODUCT_CODE and ESEWA_SECRET_KEY in Settings -> Secrets.',
      });
      return;
    }

    const amount = Number(req.body?.amount);
    const taxAmount = Number(req.body?.taxAmount ?? 0);
    const serviceCharge = Number(req.body?.serviceCharge ?? 0);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) {
      res.status(400).json({ error: 'Amount must be a positive NPR value.' });
      return;
    }
    if (!Number.isFinite(taxAmount) || taxAmount < 0 || taxAmount > 10_000_000) {
      res.status(400).json({ error: 'Tax amount must be a valid non-negative NPR value.' });
      return;
    }
    if (!Number.isFinite(serviceCharge) || serviceCharge < 0 || serviceCharge > 10_000_000) {
      res.status(400).json({ error: 'Service charge must be a valid non-negative NPR value.' });
      return;
    }
    const safeTax = taxAmount;
    const safeSvc = serviceCharge;
    const totalAmount = Number((amount + safeTax + safeSvc).toFixed(2));
    const rawUuid = typeof req.body?.transactionUuid === 'string' ? req.body.transactionUuid.trim() : '';
    const transactionUuid = /^[a-zA-Z0-9_-]{4,64}$/.test(rawUuid)
      ? rawUuid
      : `OPT-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

    const totalStr = totalAmount.toFixed(2);
    const signedFieldNames = 'total_amount,transaction_uuid,product_code';
    const message = `total_amount=${totalStr},transaction_uuid=${transactionUuid},product_code=${cfg.productCode}`;
    const signature = crypto
      .createHmac('sha256', cfg.secretKey)
      .update(message, 'utf8')
      .digest('base64');

    const actionUrl =
      cfg.mode === 'live'
        ? 'https://epay.esewa.com.np/api/epay/main/v2/form'
        : 'https://rc-epay.esewa.com.np/api/epay/main/v2/form';

    const successUrl = resolveSafeCallbackUrl(req, req.body?.successUrl, '/?payment=esewa_success');
    const failureUrl = resolveSafeCallbackUrl(req, req.body?.failureUrl, '/?payment=esewa_failed');

    res.json({
      gateway: 'eSewa',
      mode: cfg.mode,
      actionUrl,
      transactionUuid,
      fields: {
        amount: amount.toFixed(2),
        tax_amount: safeTax.toFixed(2),
        total_amount: totalStr,
        transaction_uuid: transactionUuid,
        product_code: cfg.productCode,
        product_service_charge: safeSvc.toFixed(2),
        product_delivery_charge: '0',
        success_url: successUrl,
        failure_url: failureUrl,
        signed_field_names: signedFieldNames,
        signature,
      },
    });
  });

  app.post('/api/payments/nepal/esewa/verify', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to verify an eSewa payment.' });
      return;
    }

    const cfg = getNepalPaymentConfig().esewa;
    if (!cfg.configured) {
      res.status(503).json({
        configured: false,
        error: 'eSewa is not configured yet. Add ESEWA_PRODUCT_CODE and ESEWA_SECRET_KEY in Settings -> Secrets.',
      });
      return;
    }

    const transactionUuid =
      typeof req.body?.transactionUuid === 'string' ? req.body.transactionUuid.trim() : '';
    const totalAmount = Number(req.body?.totalAmount);
    if (!/^[a-zA-Z0-9_-]{3,80}$/.test(transactionUuid)) {
      res.status(400).json({ error: 'Enter a valid eSewa transaction UUID.' });
      return;
    }
    if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
      res.status(400).json({ error: 'Enter the positive total NPR amount paid.' });
      return;
    }

    const base =
      cfg.mode === 'live'
        ? 'https://epay.esewa.com.np/api/epay/transaction/status/'
        : 'https://rc.esewa.com.np/api/epay/transaction/status/';
    const statusUrl = new URL(base);
    statusUrl.searchParams.set('product_code', cfg.productCode);
    statusUrl.searchParams.set('total_amount', totalAmount.toFixed(2));
    statusUrl.searchParams.set('transaction_uuid', transactionUuid);

    try {
      const upstream = await fetch(statusUrl.toString(), {
        method: 'GET',
        signal: AbortSignal.timeout(12_000),
      });
      const data = (await upstream.json().catch(() => ({}))) as Record<string, unknown>;
      if (!upstream.ok) {
        res.status(502).json({
          error: typeof data.error_message === 'string' ? data.error_message : `eSewa lookup returned HTTP ${upstream.status}.`,
        });
        return;
      }
      const status = typeof data.status === 'string' ? data.status : 'UNKNOWN';
      res.json({
        gateway: 'eSewa',
        mode: cfg.mode,
        verified: status.toUpperCase() === 'COMPLETE',
        status,
        refId: typeof data.ref_id === 'string' ? data.ref_id : null,
        transactionUuid,
        totalAmount: Number(data.total_amount ?? totalAmount),
      });
    } catch {
      res.status(502).json({
        error: 'Could not reach eSewa verification endpoint. Please retry.',
      });
    }
  });

  app.post('/api/payments/nepal/khalti/initiate', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to initiate a Khalti payment.' });
      return;
    }

    const cfg = getNepalPaymentConfig().khalti;
    if (!cfg.configured) {
      res.status(503).json({
        configured: false,
        error: 'Khalti is not configured yet. Add KHALTI_SECRET_KEY in Settings -> Secrets.',
      });
      return;
    }

    const amountNpr = Number(req.body?.amountNpr);
    const purchaseOrderId =
      typeof req.body?.purchaseOrderId === 'string' ? req.body.purchaseOrderId.trim() : '';
    const purchaseOrderName =
      typeof req.body?.purchaseOrderName === 'string' ? req.body.purchaseOrderName.trim() : '';
    const customerName =
      typeof req.body?.customerName === 'string' ? req.body.customerName.trim().slice(0, 80) : 'ISP Subscriber';
    const customerEmail =
      typeof req.body?.customerEmail === 'string' ? req.body.customerEmail.trim().slice(0, 120) : '';
    const customerPhone =
      typeof req.body?.customerPhone === 'string' ? req.body.customerPhone.trim().slice(0, 24) : '';

    if (!Number.isFinite(amountNpr) || amountNpr < 10 || amountNpr > 10_000_000) {
      res.status(400).json({ error: 'Khalti amount must be at least NPR 10.' });
      return;
    }
    const orderId = /^[a-zA-Z0-9_-]{3,64}$/.test(purchaseOrderId)
      ? purchaseOrderId
      : `OPT-KH-${Date.now()}`;
    const orderName = (purchaseOrderName || 'Internet Recharge').slice(0, 100);
    const returnUrl = resolveSafeCallbackUrl(req, req.body?.returnUrl, '/?payment=khalti_return');
    const websiteUrl = resolveSafeCallbackUrl(req, null, '/');

    const endpoint =
      cfg.mode === 'live'
        ? 'https://khalti.com/api/v2/epayment/initiate/'
        : 'https://dev.khalti.com/api/v2/epayment/initiate/';

    try {
      const upstream = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Key ${cfg.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          return_url: returnUrl,
          website_url: websiteUrl,
          amount: Math.round(amountNpr * 100),
          purchase_order_id: orderId,
          purchase_order_name: orderName,
          customer_info: {
            name: customerName,
            ...(customerEmail ? { email: customerEmail } : {}),
            ...(customerPhone ? { phone: customerPhone } : {}),
          },
        }),
        signal: AbortSignal.timeout(12_000),
      });
      const data = (await upstream.json().catch(() => ({}))) as Record<string, unknown>;
      if (!upstream.ok) {
        res.status(502).json({
          error:
            typeof data.detail === 'string'
              ? data.detail
              : `Khalti initiate returned HTTP ${upstream.status}.`,
        });
        return;
      }

      const rawPayUrl = typeof data.payment_url === 'string' ? data.payment_url : '';
      const safePayUrl = isSafeExternalHttpsUrl(rawPayUrl) ? rawPayUrl : null;
      res.json({
        gateway: 'Khalti',
        mode: cfg.mode,
        pidx: typeof data.pidx === 'string' ? data.pidx : null,
        paymentUrl: safePayUrl,
        expiresAt: typeof data.expires_at === 'string' ? data.expires_at : null,
        orderId,
        amountNpr,
      });
    } catch {
      res.status(502).json({
        error: 'Could not reach Khalti payment gateway. Please retry.',
      });
    }
  });

  app.post('/api/payments/nepal/khalti/verify', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to verify a Khalti payment.' });
      return;
    }

    const cfg = getNepalPaymentConfig().khalti;
    if (!cfg.configured) {
      res.status(503).json({
        configured: false,
        error: 'Khalti is not configured yet. Add KHALTI_SECRET_KEY in Settings -> Secrets.',
      });
      return;
    }

    const pidx = typeof req.body?.pidx === 'string' ? req.body.pidx.trim() : '';
    if (!/^[a-zA-Z0-9_-]{4,120}$/.test(pidx)) {
      res.status(400).json({ error: 'Enter a valid Khalti pidx token.' });
      return;
    }

    const endpoint =
      cfg.mode === 'live'
        ? 'https://khalti.com/api/v2/epayment/lookup/'
        : 'https://dev.khalti.com/api/v2/epayment/lookup/';

    try {
      const upstream = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Key ${cfg.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ pidx }),
        signal: AbortSignal.timeout(12_000),
      });
      const data = (await upstream.json().catch(() => ({}))) as Record<string, unknown>;
      if (!upstream.ok) {
        res.status(502).json({
          error:
            typeof data.detail === 'string'
              ? data.detail
              : `Khalti lookup returned HTTP ${upstream.status}.`,
        });
        return;
      }
      const status = typeof data.status === 'string' ? data.status : 'Unknown';
      const totalPaisa = Number(data.total_amount ?? 0);
      res.json({
        gateway: 'Khalti',
        mode: cfg.mode,
        verified: status === 'Completed',
        status,
        pidx,
        transactionId: typeof data.transaction_id === 'string' ? data.transaction_id : null,
        totalAmountNpr: Number.isFinite(totalPaisa) ? Number((totalPaisa / 100).toFixed(2)) : 0,
      });
    } catch {
      res.status(502).json({
        error: 'Could not reach Khalti verification endpoint. Please retry.',
      });
    }
  });

  app.post('/api/payments/nepal/fonepay/sign', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to sign a Fonepay payment request.' });
      return;
    }

    const cfg = getNepalPaymentConfig().fonepay;
    if (!cfg.configured) {
      res.status(503).json({
        configured: false,
        error: 'Fonepay is not configured yet. Add FONEPAY_MERCHANT_CODE and FONEPAY_SECRET_KEY in Settings -> Secrets.',
      });
      return;
    }

    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) {
      res.status(400).json({ error: 'Amount must be a positive NPR value.' });
      return;
    }
    const rawPrn = typeof req.body?.prn === 'string' ? req.body.prn.trim() : '';
    const prn = /^[a-zA-Z0-9_-]{4,50}$/.test(rawPrn)
      ? rawPrn
      : `FP-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
    const remarks1 = (typeof req.body?.remarks1 === 'string' ? req.body.remarks1.replace(/[,\r\n]+/g, ' ').trim() : 'ISP Recharge').slice(0, 60) || 'ISP Recharge';
    const remarks2 = (typeof req.body?.remarks2 === 'string' ? req.body.remarks2.replace(/[,\r\n]+/g, ' ').trim() : 'OptiRoute').slice(0, 60) || 'OptiRoute';
    const now = new Date();
    const dt = `${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}/${now.getFullYear()}`;
    const ru = resolveSafeCallbackUrl(req, req.body?.returnUrl, '/?payment=fonepay_return');
    const amtStr = amount.toFixed(2);
    const pid = cfg.merchantCode;
    const md = 'P';
    const crn = 'NPR';

    const payloadToSign = `${pid},${md},${prn},${amtStr},${crn},${dt},${remarks1},${remarks2},${ru}`;
    const dv = crypto
      .createHmac('sha512', cfg.secretKey)
      .update(payloadToSign, 'utf8')
      .digest('hex');

    const actionUrl =
      cfg.mode === 'live'
        ? 'https://clientapi.fonepay.com/api/merchantRequest'
        : 'https://dev-clientapi.fonepay.com/api/merchantRequest';

    res.json({
      gateway: 'Fonepay',
      mode: cfg.mode,
      actionUrl,
      prn,
      fields: {
        PID: pid,
        MD: md,
        PRN: prn,
        AMT: amtStr,
        CRN: crn,
        DT: dt,
        R1: remarks1,
        R2: remarks2,
        RU: ru,
        DV: dv,
      },
    });
  });

  // 15. Real-Time Employee & Branch Chat (Server-Authoritative REST + SSE Stream)
  // Protected by Bearer session or verified Firebase ID token (zero tokens in query strings).
  interface ChatMessageRecord {
    id: string;
    clientMsgId: string;
    channelId: string;
    senderActor: string;
    senderName: string;
    senderRole: string;
    branchLabel: string;
    body: string;
    tagType?: 'ticket' | 'onu' | 'ext' | 'branch';
    tagValue?: string;
    createdAt: string;
  }

  interface ChatClientConn {
    id: string;
    actor: string;
    displayName: string;
    role: string;
    res: express.Response;
  }

  const MAX_CHAT_PER_CHANNEL = 200;
  const MAX_CHAT_CHANNELS = 120;
  const CHANNEL_ID_REGEX = /^[a-z0-9:_-]{2,64}$/;
  const chatMessagesByChannel = new Map<string, ChatMessageRecord[]>();
  const chatSeenClientIds = new Set<string>();
  const chatSubscribers = new Set<ChatClientConn>();

  function broadcastChatEvent(eventName: string, payload: unknown): void {
    const serialized = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of chatSubscribers) {
      try {
        client.res.write(serialized);
      } catch {
        chatSubscribers.delete(client);
      }
    }
  }

  function getChatPresenceList(): Array<{ actor: string; displayName: string; role: string }> {
    const byActor = new Map<string, { actor: string; displayName: string; role: string }>();
    for (const conn of chatSubscribers) {
      if (!byActor.has(conn.actor)) {
        byActor.set(conn.actor, {
          actor: conn.actor,
          displayName: conn.displayName,
          role: conn.role,
        });
      }
    }
    return Array.from(byActor.values());
  }

  function resolveChatCallerIdentity(
    req: express.Request,
    actor: string
  ): { actor: string; displayName: string; role: string } {
    const sessionCtx = extractBearerSession(req);
    if (sessionCtx) {
      return {
        actor: sessionCtx.session.username,
        displayName: sessionCtx.session.displayName,
        role: sessionCtx.session.role,
      };
    }
    const label = actor.includes('@') ? actor.split('@')[0] : actor;
    return {
      actor,
      displayName: label.slice(0, 60),
      role: 'operator',
    };
  }

  // Heartbeat keepalive for SSE connections
  const chatHeartbeatTimer = setInterval(() => {
    for (const conn of chatSubscribers) {
      try {
        conn.res.write(': ping\n\n');
      } catch {
        chatSubscribers.delete(conn);
      }
    }
  }, 20_000);
  if (typeof chatHeartbeatTimer.unref === 'function') chatHeartbeatTimer.unref();

  app.get('/api/chat/state', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to access live employee & branch chat.' });
      return;
    }
    const channelId = typeof req.query?.channelId === 'string' ? req.query.channelId.trim().toLowerCase() : '';
    const allChannels: Record<string, ChatMessageRecord[]> = {};
    if (channelId && CHANNEL_ID_REGEX.test(channelId)) {
      allChannels[channelId] = chatMessagesByChannel.get(channelId) ?? [];
    } else {
      for (const [key, list] of chatMessagesByChannel.entries()) {
        allChannels[key] = list.slice(-100);
      }
    }
    res.json({
      self: resolveChatCallerIdentity(req, caller.actor),
      presence: getChatPresenceList(),
      messagesByChannel: allChannels,
    });
  });

  app.post('/api/chat/messages', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to send chat messages.' });
      return;
    }

    const identity = resolveChatCallerIdentity(req, caller.actor);
    const channelId = typeof req.body?.channelId === 'string' ? req.body.channelId.trim().toLowerCase() : '';
    const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
    const rawClientMsgId =
      typeof req.body?.clientMsgId === 'string' ? req.body.clientMsgId.trim() : '';
    const clientMsgId = /^[a-zA-Z0-9_-]{4,64}$/.test(rawClientMsgId)
      ? rawClientMsgId
      : `msg-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const branchLabel =
      typeof req.body?.branchLabel === 'string'
        ? req.body.branchLabel.trim().slice(0, 40)
        : 'HQ NOC';
    const rawTagType = typeof req.body?.tagType === 'string' ? req.body.tagType : '';
    const tagType =
      rawTagType === 'ticket' || rawTagType === 'onu' || rawTagType === 'ext' || rawTagType === 'branch'
        ? rawTagType
        : undefined;
    const tagValue =
      tagType && typeof req.body?.tagValue === 'string'
        ? req.body.tagValue.trim().slice(0, 48)
        : undefined;

    if (!CHANNEL_ID_REGEX.test(channelId)) {
      res.status(400).json({ error: 'Invalid chat channel ID.' });
      return;
    }
    if (!body || body.length > 1000) {
      res.status(400).json({ error: 'Message must be between 1 and 1000 characters.' });
      return;
    }

    // Idempotent duplicate guard
    if (chatSeenClientIds.has(clientMsgId)) {
      const existingList = chatMessagesByChannel.get(channelId) ?? [];
      const found = existingList.find((m) => m.clientMsgId === clientMsgId);
      if (found) {
        res.status(200).json({ ok: true, duplicate: true, message: found });
        return;
      }
    }

    if (!chatMessagesByChannel.has(channelId) && chatMessagesByChannel.size >= MAX_CHAT_CHANNELS) {
      const oldestChannel = chatMessagesByChannel.keys().next().value;
      if (oldestChannel) chatMessagesByChannel.delete(oldestChannel);
    }

    const message: ChatMessageRecord = {
      id: `cm-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      clientMsgId,
      channelId,
      senderActor: identity.actor,
      senderName: identity.displayName,
      senderRole: identity.role,
      branchLabel: branchLabel || 'HQ NOC',
      body,
      ...(tagType && tagValue ? { tagType, tagValue } : {}),
      createdAt: new Date().toISOString(),
    };

    const list = chatMessagesByChannel.get(channelId) ?? [];
    list.push(message);
    if (list.length > MAX_CHAT_PER_CHANNEL) {
      const removed = list.splice(0, list.length - MAX_CHAT_PER_CHANNEL);
      for (const item of removed) chatSeenClientIds.delete(item.clientMsgId);
    }
    chatMessagesByChannel.set(channelId, list);
    chatSeenClientIds.add(clientMsgId);

    broadcastChatEvent('message:created', message);
    res.status(201).json({ ok: true, message });
  });

  app.get('/api/chat/stream', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to connect to live chat stream.' });
      return;
    }

    const identity = resolveChatCallerIdentity(req, caller.actor);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') res.flushHeaders();

    const conn: ChatClientConn = {
      id: crypto.randomBytes(8).toString('hex'),
      actor: identity.actor,
      displayName: identity.displayName,
      role: identity.role,
      res,
    };
    chatSubscribers.add(conn);

    res.write(`event: presence:update\ndata: ${JSON.stringify(getChatPresenceList())}\n\n`);
    broadcastChatEvent('presence:update', getChatPresenceList());

    req.on('close', () => {
      chatSubscribers.delete(conn);
      broadcastChatEvent('presence:update', getChatPresenceList());
    });
  });

  // ---------------------------------------------------------------------------
  // Server-authoritative CCTV Camera Fleet, FTP Config & Live Connectivity Tests
  // ---------------------------------------------------------------------------
  interface ServerCctvCamera {
    id: string;
    name: string;
    brand: string;
    model: string;
    branchName: string;
    location: string;
    ip: string;
    rtspPort: number;
    onvifPort: number;
    username: string;
    mainPath: string;
    subPath: string;
    webStreamUrl: string;
    ftpEnabled: boolean;
    recordingMode: 'Continuous' | 'Motion' | 'Scheduled';
    status: 'Online' | 'FTP Active' | 'Pending Check' | 'Offline';
  }

  interface ServerFtpConfig {
    protocol: 'SFTP' | 'FTPS' | 'FTP';
    host: string;
    port: number;
    username: string;
    basePath: string;
    passiveMode: boolean;
    retentionDays: number;
    cctvVlanId: number;
    hlsGatewayBase: string;
  }

  const MAX_CCTV_CAMERAS = 100;
  let serverFtpConfig: ServerFtpConfig = {
    protocol: 'SFTP',
    host: '10.60.0.20',
    port: 22,
    username: 'cctv-upload',
    basePath: '/recordings/{branch}/{camera}/{date}/',
    passiveMode: true,
    retentionDays: 30,
    cctvVlanId: 500,
    hlsGatewayBase: 'http://127.0.0.1:8888',
  };

  let serverCctvCameras: ServerCctvCamera[] = [
    {
      id: 'cam-1',
      name: 'HQ-NOC-RACK-01',
      brand: 'Hikvision',
      model: 'DS-2CD2143G2-I',
      branchName: 'HQ Core NOC',
      location: 'Core Server Rack Room',
      ip: '10.60.0.101',
      rtspPort: 554,
      onvifPort: 80,
      username: 'admin',
      mainPath: '/Streaming/Channels/101',
      subPath: '/Streaming/Channels/102',
      webStreamUrl: '',
      ftpEnabled: true,
      recordingMode: 'Continuous',
      status: 'Pending Check',
    },
    {
      id: 'cam-2',
      name: 'HQ-GATE-MAIN',
      brand: 'Dahua',
      model: 'IPC-HDW2431T',
      branchName: 'HQ Core NOC',
      location: 'Main Entrance Gate',
      ip: '10.60.0.102',
      rtspPort: 554,
      onvifPort: 80,
      username: 'admin',
      mainPath: '/cam/realmonitor?channel=1&subtype=0',
      subPath: '/cam/realmonitor?channel=1&subtype=1',
      webStreamUrl: '',
      ftpEnabled: true,
      recordingMode: 'Motion',
      status: 'Pending Check',
    },
    {
      id: 'cam-3',
      name: 'PKR-POP-OLT',
      brand: 'Uniview (UNV)',
      model: 'IPC3614LE',
      branchName: 'Pokhara Branch',
      location: 'POP OLT & Battery Room',
      ip: '10.60.1.101',
      rtspPort: 554,
      onvifPort: 80,
      username: 'admin',
      mainPath: '/unicast/c1/s0/live',
      subPath: '/unicast/c1/s1/live',
      webStreamUrl: '',
      ftpEnabled: true,
      recordingMode: 'Continuous',
      status: 'Pending Check',
    },
    {
      id: 'cam-4',
      name: 'STORE-FIBER-DRUMS',
      brand: 'TP-Link VIGI / Tapo',
      model: 'VIGI C340',
      branchName: 'HQ Core NOC',
      location: 'Warehouse Yard',
      ip: '10.60.0.104',
      rtspPort: 554,
      onvifPort: 2020,
      username: 'admin',
      mainPath: '/stream1',
      subPath: '/stream2',
      webStreamUrl: '',
      ftpEnabled: false,
      recordingMode: 'Motion',
      status: 'Pending Check',
    },
  ];

  function isValidProbeHost(raw: string): boolean {
    const host = raw.trim().toLowerCase().replace(/^\[|\]$/g, '');
    if (!host || host.length > 253) return false;
    return /^[a-z0-9.:-]+$/.test(host);
  }

  function isAlwaysBlockedProbeHost(raw: string): boolean {
    const host = raw.trim().toLowerCase().replace(/^\[|\]$/g, '');
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host === 'metadata' ||
      host === 'metadata.google.internal' ||
      host === '100.100.100.200' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '::' ||
      host.startsWith('::ffff:127.') ||
      host.startsWith('::ffff:7f') ||
      host.startsWith('::ffff:169.254.') ||
      host.startsWith('::ffff:a9fe:') ||
      host.startsWith('::ffff:0.') ||
      host.startsWith('::ffff:0000:')
    ) {
      return true;
    }
    return /^(127\.|169\.254\.|0\.)/.test(host);
  }

  function isPrivateLanHost(raw: string): boolean {
    const host = raw.trim().toLowerCase().replace(/^\[|\]$/g, '');
    if (
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.startsWith('fe80:') ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('::ffff:10.') ||
      host.startsWith('::ffff:192.168.')
    ) {
      return true;
    }
    if (/^(10\.|192\.168\.)/.test(host)) return true;
    const m100 = host.match(/^100\.(\d+)\./);
    if (m100 && Number(m100[1]) >= 64 && Number(m100[1]) <= 127) return true;
    const m172 = host.match(/^172\.(\d+)\./);
    if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) return true;
    return false;
  }

  function sanitizeWebMediaUrl(raw: unknown): string {
    if (typeof raw !== 'string') return '';
    const trimmed = raw.trim();
    if (!trimmed) return '';
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
      if (parsed.username || parsed.password) return '';
      return parsed.toString();
    } catch {
      return '';
    }
  }

  function probeTcpPort(host: string, port: number, timeoutMs = 3000): Promise<{
    reachable: boolean;
    latencyMs: number;
    banner: string;
    errorCode?: string;
  }> {
    return new Promise((resolve) => {
      const started = Date.now();
      let settled = false;
      let banner = '';
      const socket = net.createConnection({ host, port });
      socket.setTimeout(timeoutMs);

      const finish = (reachable: boolean, errorCode?: string) => {
        if (settled) return;
        settled = true;
        const latencyMs = Date.now() - started;
        try {
          socket.destroy();
        } catch {
          // ignore destroy errors
        }
        resolve({ reachable, latencyMs, banner, errorCode });
      };

      socket.on('connect', () => {
        // Wait briefly for FTP/SSH greeting banner, otherwise resolve connected
        const bannerWait = setTimeout(() => finish(true), 350);
        socket.once('data', (chunk) => {
          clearTimeout(bannerWait);
          banner = chunk
            .toString('utf8')
            .split(/\r?\n/)[0]
            .replace(/[^\x20-\x7E]/g, '')
            .slice(0, 120);
          finish(true);
        });
      });

      socket.on('timeout', () => finish(false, 'ETIMEDOUT'));
      socket.on('error', (err: NodeJS.ErrnoException) => finish(false, err.code || 'ECONNFAILED'));
    });
  }

  app.get('/api/cctv/state', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to load synced CCTV cameras & FTP config.' });
      return;
    }
    res.json({
      cameras: serverCctvCameras,
      ftpConfig: serverFtpConfig,
      privateLanProbesEnabled: process.env.ALLOW_PRIVATE_LAN_PROBES === 'true',
    });
  });

  app.put('/api/cctv/ftp', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to save FTP/SFTP settings.' });
      return;
    }
    const sessionCtx = extractBearerSession(req);
    if (sessionCtx && sessionCtx.session.role === 'viewer') {
      res.status(403).json({ error: 'Viewer role cannot modify FTP/SFTP settings.' });
      return;
    }
    const body = req.body ?? {};
    const protocol = body.protocol === 'FTP' || body.protocol === 'FTPS' ? body.protocol : 'SFTP';
    const host = typeof body.host === 'string' ? body.host.trim().slice(0, 253) : '';
    const port = Number(body.port);
    const username = typeof body.username === 'string' ? body.username.trim().slice(0, 64) : '';
    const basePath = typeof body.basePath === 'string' ? body.basePath.trim().slice(0, 160) : '/recordings/';
    const retentionDays = Math.min(Math.max(Number(body.retentionDays) || 30, 1), 3650);
    const cctvVlanId = Math.min(Math.max(Number(body.cctvVlanId) || 500, 1), 4094);
    const hlsGatewayBase = sanitizeWebMediaUrl(body.hlsGatewayBase) || 'http://127.0.0.1:8888';

    if (!isValidProbeHost(host)) {
      res.status(400).json({ error: 'Enter a valid storage server hostname or IP address.' });
      return;
    }
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      res.status(400).json({ error: 'Port must be between 1 and 65535.' });
      return;
    }

    serverFtpConfig = {
      protocol,
      host,
      port,
      username: username || 'cctv-upload',
      basePath: basePath || '/recordings/',
      passiveMode: Boolean(body.passiveMode),
      retentionDays,
      cctvVlanId,
      hlsGatewayBase,
    };
    res.json({ ok: true, ftpConfig: serverFtpConfig });
  });

  app.post('/api/cctv/cameras', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to save cameras on the server.' });
      return;
    }
    const sessionCtx = extractBearerSession(req);
    if (sessionCtx && sessionCtx.session.role === 'viewer') {
      res.status(403).json({ error: 'Viewer role cannot add or edit CCTV cameras.' });
      return;
    }
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 64) : '';
    const ip = typeof body.ip === 'string' ? body.ip.trim().slice(0, 253) : '';
    const rtspPort = Number(body.rtspPort) || 554;
    const onvifPort = Number(body.onvifPort) || 80;
    if (!name || !isValidProbeHost(ip)) {
      res.status(400).json({ error: 'Provide a valid camera name and IP/hostname.' });
      return;
    }
    if (!Number.isInteger(rtspPort) || rtspPort < 1 || rtspPort > 65535) {
      res.status(400).json({ error: 'RTSP port must be between 1 and 65535.' });
      return;
    }
    const rawId = typeof body.id === 'string' ? body.id.trim() : '';
    const id = /^[a-zA-Z0-9_-]{3,48}$/.test(rawId) ? rawId : `cam-${Date.now()}`;
    const recMode =
      body.recordingMode === 'Motion' || body.recordingMode === 'Scheduled'
        ? body.recordingMode
        : 'Continuous';
    const nextStatus: ServerCctvCamera['status'] =
      body.status === 'Online' || body.status === 'FTP Active' || body.status === 'Offline'
        ? body.status
        : 'Pending Check';

    const record: ServerCctvCamera = {
      id,
      name: name.toUpperCase(),
      brand: typeof body.brand === 'string' ? body.brand.trim().slice(0, 48) : 'Generic ONVIF',
      model: typeof body.model === 'string' ? body.model.trim().slice(0, 48) : 'ONVIF IP Cam',
      branchName: typeof body.branchName === 'string' ? body.branchName.trim().slice(0, 64) : 'HQ Core NOC',
      location: typeof body.location === 'string' ? body.location.trim().slice(0, 80) : 'Site Area',
      ip,
      rtspPort,
      onvifPort: Number.isInteger(onvifPort) && onvifPort >= 1 && onvifPort <= 65535 ? onvifPort : 80,
      username: typeof body.username === 'string' ? body.username.trim().slice(0, 64) : 'admin',
      mainPath: typeof body.mainPath === 'string' ? body.mainPath.trim().slice(0, 160) : '/live/stream1',
      subPath: typeof body.subPath === 'string' ? body.subPath.trim().slice(0, 160) : '/live/stream2',
      webStreamUrl: sanitizeWebMediaUrl(body.webStreamUrl),
      ftpEnabled: Boolean(body.ftpEnabled),
      recordingMode: recMode,
      status: nextStatus,
    };

    const existingIdx = serverCctvCameras.findIndex((c) => c.id === id);
    if (existingIdx >= 0) {
      serverCctvCameras[existingIdx] = record;
    } else {
      if (serverCctvCameras.length >= MAX_CCTV_CAMERAS) {
        res.status(400).json({ error: `Camera limit reached (${MAX_CCTV_CAMERAS}).` });
        return;
      }
      serverCctvCameras = [record, ...serverCctvCameras];
    }
    res.status(201).json({ ok: true, camera: record });
  });

  app.delete('/api/cctv/cameras/:id', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to remove cameras.' });
      return;
    }
    const sessionCtx = extractBearerSession(req);
    if (sessionCtx && sessionCtx.session.role === 'viewer') {
      res.status(403).json({ error: 'Viewer role cannot delete CCTV cameras.' });
      return;
    }
    const id = req.params.id;
    const before = serverCctvCameras.length;
    serverCctvCameras = serverCctvCameras.filter((c) => c.id !== id);
    res.json({ ok: true, deleted: serverCctvCameras.length < before });
  });

  app.post('/api/cctv/test', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to run live connectivity tests.' });
      return;
    }
    const targetType = req.body?.targetType;
    const allowPrivateLan = process.env.ALLOW_PRIVATE_LAN_PROBES === 'true';

    if (targetType === 'stream') {
      const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
      if (!isSafeExternalHttpsUrl(rawUrl)) {
        res.status(200).json({
          ok: false,
          reachable: false,
          cloudLimited: rawUrl.startsWith('http://') || isPrivateLanHost((() => {
            try { return new URL(rawUrl).hostname; } catch { return ''; }
          })()),
          latencyMs: 0,
          message:
            'Only public https:// stream URLs can be probed from this cloud server. For local LAN streams, run OptiRoute on your local server or test playback directly in the browser.',
        });
        return;
      }

      const started = Date.now();
      try {
        const probeRes = await fetch(rawUrl, {
          method: 'GET',
          headers: { Range: 'bytes=0-1023' },
          redirect: 'manual',
          signal: AbortSignal.timeout(4500),
        });
        const latencyMs = Date.now() - started;
        const contentType = probeRes.headers.get('content-type') || 'unknown';
        try {
          await probeRes.body?.cancel();
        } catch {
          // ignore
        }
        const ok = probeRes.status >= 200 && probeRes.status < 400;
        res.json({
          ok,
          reachable: ok,
          status: probeRes.status,
          contentType,
          latencyMs,
          message: ok
            ? `Stream responded HTTP ${probeRes.status} (${contentType}) in ${latencyMs}ms.`
            : `Stream returned HTTP ${probeRes.status} (${contentType}).`,
        });
      } catch {
        res.json({
          ok: false,
          reachable: false,
          latencyMs: Date.now() - started,
          message: 'Stream did not respond before timeout or blocked the request.',
        });
      }
      return;
    }

    if (targetType === 'camera' || targetType === 'ftp') {
      const host = typeof req.body?.host === 'string' ? req.body.host.trim() : '';
      const port = Number(req.body?.port);
      if (!isValidProbeHost(host) || !Number.isInteger(port) || port < 1 || port > 65535) {
        res.status(400).json({ error: 'Provide a valid host/IP and port (1–65535).' });
        return;
      }
      if (isAlwaysBlockedProbeHost(host)) {
        res.status(403).json({ error: 'Loopback and metadata addresses cannot be probed.' });
        return;
      }
      if (isPrivateLanHost(host) && !allowPrivateLan) {
        res.json({
          ok: false,
          reachable: false,
          cloudLimited: true,
          latencyMs: 0,
          message: `Cannot reach private LAN IP ${host}:${port} from the cloud server. Run OptiRoute on your local office server with ALLOW_PRIVATE_LAN_PROBES=true to test real cameras & FTP servers.`,
        });
        return;
      }

      const result = await probeTcpPort(host, port, 3000);
      res.json({
        ok: result.reachable,
        reachable: result.reachable,
        latencyMs: result.latencyMs,
        banner: result.banner,
        errorCode: result.errorCode,
        message: result.reachable
          ? `Connected to ${host}:${port} in ${result.latencyMs}ms${result.banner ? ` — ${result.banner}` : '.'}`
          : `Could not connect to ${host}:${port} (${result.errorCode || 'unreachable'}).`,
      });
      return;
    }

    res.status(400).json({ error: 'Invalid targetType. Use stream, camera, or ftp.' });
  });

  // ---------------------------------------------------------------------------
  // Real SSH Direct Device Push (OLT / Switch / BNG / MikroTik)
  // Credentials remain strictly in request memory — never logged or persisted.
  // ---------------------------------------------------------------------------
  function stripAnsiAndControl(input: string): string {
    return input
      .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '')
      .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, '');
  }

  app.get('/api/devices/push-status', (_req, res) => {
    res.json({
      driverReady: true,
      lanPushEnabled: process.env.ALLOW_PRIVATE_LAN_PROBES === 'true',
    });
  });

  app.post('/api/devices/push-cli', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to push settings directly to a real device.' });
      return;
    }
    const sessionCtx = extractBearerSession(req);
    if (sessionCtx && sessionCtx.session.role === 'viewer') {
      res.status(403).json({ error: 'Viewer role cannot push configuration changes to network devices.' });
      return;
    }

    const host = typeof req.body?.host === 'string' ? req.body.host.trim() : '';
    const port = Number(req.body?.port) || 22;
    const username = typeof req.body?.username === 'string' ? req.body.username.trim().slice(0, 64) : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const rawCommands = Array.isArray(req.body?.commands) ? req.body.commands : [];

    if (!isValidProbeHost(host) || !Number.isInteger(port) || port < 1 || port > 65535) {
      res.status(400).json({ error: 'Enter a valid device IP/hostname and SSH port (1–65535).' });
      return;
    }
    if (!username || !password) {
      res.status(400).json({ error: 'Enter the device SSH username and password (session only, never saved).' });
      return;
    }
    if (isAlwaysBlockedProbeHost(host)) {
      res.status(403).json({ error: 'Loopback and cloud metadata addresses cannot be targeted.' });
      return;
    }

    const commands = rawCommands
      .filter((line: unknown): line is string => typeof line === 'string')
      .map((line: string) => line.replace(/[\r\n\0]/g, ' ').trim())
      .filter((line: string) => line.length > 0 && !line.startsWith('!') && !line.startsWith('#'));

    if (commands.length === 0) {
      res.status(400).json({ error: 'No CLI commands provided to push.' });
      return;
    }
    if (commands.length > 120) {
      res.status(400).json({ error: 'Maximum 120 commands per push batch.' });
      return;
    }
    const totalBytes = commands.join('\n').length;
    if (totalBytes > 16_384) {
      res.status(400).json({ error: 'Command batch exceeds 16 KB limit.' });
      return;
    }

    if (isPrivateLanHost(host) && process.env.ALLOW_PRIVATE_LAN_PROBES !== 'true') {
      res.status(200).json({
        ok: false,
        cloudLimited: true,
        latencyMs: 0,
        output: '',
        message: `Cloud server cannot reach private LAN device ${host}:${port}. On your local Ubuntu/office server, set ALLOW_PRIVATE_LAN_PROBES=true in .env and click Push & Save again to send directly via SSH.`,
      });
      return;
    }

    const started = Date.now();
    const ssh = new SshClient();
    let settled = false;
    let outputBuffer = '';

    const finish = (statusCode: number, payload: Record<string, unknown>) => {
      if (settled) return;
      settled = true;
      clearTimeout(overallTimer);
      try {
        ssh.end();
      } catch {
        // ignore close error
      }
      if (!res.headersSent) {
        res.status(statusCode).json(payload);
      }
    };

    const overallTimer = setTimeout(() => {
      finish(200, {
        ok: false,
        latencyMs: Date.now() - started,
        output: stripAnsiAndControl(outputBuffer).slice(-8000),
        message: `SSH session to ${host}:${port} timed out after 12 seconds.`,
      });
    }, 12_000);

    ssh.on('ready', () => {
      ssh.shell((err, stream) => {
        if (err) {
          finish(200, {
            ok: false,
            latencyMs: Date.now() - started,
            output: '',
            message: 'Connected via SSH, but the device refused an interactive CLI shell.',
          });
          return;
        }

        stream.on('data', (chunk: Buffer) => {
          if (outputBuffer.length < 16_000) {
            outputBuffer += chunk.toString('utf8');
          }
        });
        stream.stderr?.on('data', (chunk: Buffer) => {
          if (outputBuffer.length < 16_000) {
            outputBuffer += chunk.toString('utf8');
          }
        });
        stream.on('close', () => {
          finish(200, {
            ok: true,
            latencyMs: Date.now() - started,
            output: stripAnsiAndControl(outputBuffer).slice(-8000),
            message: `Pushed ${commands.length} command(s) to ${host}:${port} via SSH in ${Date.now() - started}ms.`,
          });
        });

        let idx = 0;
        const sendNext = () => {
          if (settled) return;
          if (idx < commands.length) {
            stream.write(`${commands[idx]}\n`);
            idx += 1;
            setTimeout(sendNext, 120);
          } else {
            setTimeout(() => {
              if (!settled) {
                try {
                  stream.write('exit\n');
                } catch {
                  // ignore
                }
                setTimeout(() => {
                  finish(200, {
                    ok: true,
                    latencyMs: Date.now() - started,
                    output: stripAnsiAndControl(outputBuffer).slice(-8000),
                    message: `Pushed ${commands.length} command(s) to ${host}:${port} via SSH in ${Date.now() - started}ms.`,
                  });
                }, 400);
              }
            }, 600);
          }
        };
        setTimeout(sendNext, 400);
      });
    });

    ssh.on('error', (err) => {
      const code = (err as { level?: string; code?: string }).level === 'client-authentication'
        ? 'Authentication failed (check username/password).'
        : (err as { code?: string }).code || 'Connection refused or unreachable.';
      finish(200, {
        ok: false,
        latencyMs: Date.now() - started,
        output: '',
        message: `SSH to ${host}:${port} failed: ${code}`,
      });
    });

    try {
      ssh.connect({
        host,
        port,
        username,
        password,
        readyTimeout: 6000,
        tryKeyboard: false,
      });
    } catch {
      finish(200, {
        ok: false,
        latencyMs: Date.now() - started,
        output: '',
        message: `Could not initiate SSH connection to ${host}:${port}.`,
      });
    }
  });

  // ---------------------------------------------------------------------------
  // Local Ubuntu ISP Stack Integration Bridge (FreeRADIUS, MediaMTX, GenieACS)
  // Targets come strictly from server-side .env variables (never client URLs).
  // ---------------------------------------------------------------------------
  function getConfiguredLocalHttpBase(envVarName: string): string | null {
    const raw = (process.env[envVarName] || '').trim().replace(/\/+$/, '');
    if (!raw) return null;
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
      return parsed.origin + parsed.pathname.replace(/\/+$/, '');
    } catch {
      return null;
    }
  }

  app.get('/api/integrations/status', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to check live ISP service status.' });
      return;
    }

    const radiusHost = (process.env.RADIUS_HOST || '').trim();
    const radiusAuthPort = Number(process.env.RADIUS_AUTH_PORT) || 1812;
    const radiusAcctPort = Number(process.env.RADIUS_ACCT_PORT) || 1813;
    const mediamtxApi = getConfiguredLocalHttpBase('MEDIAMTX_API_URL');
    const mediamtxHls = getConfiguredLocalHttpBase('MEDIAMTX_HLS_URL') || 'http://127.0.0.1:8888';
    const genieacsNbi = getConfiguredLocalHttpBase('GENIEACS_NBI_URL');

    const [mediamtx, genieacs] = await Promise.all([
      (async () => {
        if (!mediamtxApi) {
          return {
            configured: false,
            online: false,
            activePaths: 0,
            paths: [] as Array<{ name: string; ready: boolean; hlsUrl: string }>,
            message: 'Set MEDIAMTX_API_URL in .env (e.g. http://127.0.0.1:9997).',
          };
        }
        const started = Date.now();
        try {
          const r = await fetch(`${mediamtxApi}/v3/paths/list`, {
            signal: AbortSignal.timeout(3000),
          });
          const latencyMs = Date.now() - started;
          if (!r.ok) {
            return {
              configured: true,
              online: false,
              latencyMs,
              activePaths: 0,
              paths: [] as Array<{ name: string; ready: boolean; hlsUrl: string }>,
              message: `MediaMTX returned HTTP ${r.status}.`,
            };
          }
          const data = (await r.json()) as {
            items?: Array<{ name?: string; ready?: boolean }>;
          };
          const items = Array.isArray(data.items) ? data.items : [];
          const paths = items.slice(0, 50).map((it) => {
            const name = typeof it.name === 'string' ? it.name : 'stream';
            return {
              name,
              ready: Boolean(it.ready),
              hlsUrl: `${mediamtxHls}/${encodeURIComponent(name)}/index.m3u8`,
            };
          });
          return {
            configured: true,
            online: true,
            latencyMs,
            activePaths: paths.filter((p) => p.ready).length,
            paths,
            message: `MediaMTX online (${paths.length} path(s), ${latencyMs}ms).`,
          };
        } catch {
          return {
            configured: true,
            online: false,
            latencyMs: Date.now() - started,
            activePaths: 0,
            paths: [] as Array<{ name: string; ready: boolean; hlsUrl: string }>,
            message: 'MediaMTX API unreachable (check container & MEDIAMTX_API_URL).',
          };
        }
      })(),
      (async () => {
        if (!genieacsNbi) {
          return {
            configured: false,
            online: false,
            deviceCount: 0,
            devices: [] as Array<{ id: string; lastInform: string | null }>,
            message: 'Set GENIEACS_NBI_URL in .env (e.g. http://127.0.0.1:7557).',
          };
        }
        const started = Date.now();
        try {
          const r = await fetch(`${genieacsNbi}/devices/?projection=_id,_lastInform`, {
            signal: AbortSignal.timeout(3000),
          });
          const latencyMs = Date.now() - started;
          if (!r.ok) {
            return {
              configured: true,
              online: false,
              latencyMs,
              deviceCount: 0,
              devices: [] as Array<{ id: string; lastInform: string | null }>,
              message: `GenieACS NBI returned HTTP ${r.status}.`,
            };
          }
          const rows = (await r.json()) as Array<{ _id?: string; _lastInform?: string }>;
          const list = Array.isArray(rows) ? rows : [];
          return {
            configured: true,
            online: true,
            latencyMs,
            deviceCount: list.length,
            devices: list.slice(0, 50).map((d) => ({
              id: typeof d._id === 'string' ? d._id : 'unknown',
              lastInform: typeof d._lastInform === 'string' ? d._lastInform : null,
            })),
            message: `GenieACS online (${list.length} CPE/ONT device(s), ${latencyMs}ms).`,
          };
        } catch {
          return {
            configured: true,
            online: false,
            latencyMs: Date.now() - started,
            deviceCount: 0,
            devices: [] as Array<{ id: string; lastInform: string | null }>,
            message: 'GenieACS NBI unreachable (check container & GENIEACS_NBI_URL).',
          };
        }
      })(),
    ]);

    res.json({
      freeradius: {
        configured: Boolean(radiusHost),
        host: radiusHost || null,
        authPort: radiusAuthPort,
        acctPort: radiusAcctPort,
        message: radiusHost
          ? `Configured at ${radiusHost} (UDP ${radiusAuthPort}/${radiusAcctPort}). Verify auth with radtest on Ubuntu.`
          : 'Set RADIUS_HOST in .env after running ubuntu-isp-stack.sh.',
      },
      mediamtx,
      genieacs,
    });
  });

  app.post('/api/integrations/genieacs/reboot', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to reboot TR-069 devices.' });
      return;
    }
    const sessionCtx = extractBearerSession(req);
    if (sessionCtx && sessionCtx.session.role === 'viewer') {
      res.status(403).json({ error: 'Viewer role cannot reboot TR-069 devices.' });
      return;
    }
    const genieacsNbi = getConfiguredLocalHttpBase('GENIEACS_NBI_URL');
    if (!genieacsNbi) {
      res.status(400).json({ error: 'GENIEACS_NBI_URL is not configured in .env.' });
      return;
    }
    const deviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId.trim() : '';
    if (!deviceId || deviceId.length > 128 || !/^[a-zA-Z0-9._:%-]+$/.test(deviceId)) {
      res.status(400).json({ error: 'Invalid GenieACS device ID.' });
      return;
    }
    try {
      const r = await fetch(
        `${genieacsNbi}/devices/${encodeURIComponent(deviceId)}/tasks?connection_request`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: 'reboot' }),
          signal: AbortSignal.timeout(5000),
        }
      );
      if (!r.ok) {
        res.status(502).json({ error: `GenieACS returned HTTP ${r.status} while queueing reboot.` });
        return;
      }
      res.json({ ok: true, message: `Reboot task queued for ${deviceId}.` });
    } catch {
      res.status(502).json({ error: 'Could not reach GenieACS NBI to queue reboot task.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Live FreeRADIUS MariaDB Management Bridge (radcheck / radreply / radacct / nas)
  // Credentials come strictly from server-side .env — zero secrets sent to browser.
  // ---------------------------------------------------------------------------
  let cachedRadiusPool: mysql.Pool | null = null;
  let cachedRadiusPoolKey = '';

  function getRadiusDbConfig() {
    const host = (process.env.RADIUS_DB_HOST || '').trim();
    const port = Number(process.env.RADIUS_DB_PORT) || 3306;
    const database = (process.env.RADIUS_DB_NAME || 'radius').trim();
    const user = (process.env.RADIUS_DB_USER || 'radius').trim();
    const password = process.env.RADIUS_DB_PASSWORD || '';
    if (!host || !user || !password || !database) return null;
    if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
    return { host, port, database, user, password };
  }

  function getRadiusDbPool(): mysql.Pool | null {
    const cfg = getRadiusDbConfig();
    if (!cfg) return null;
    const key = `${cfg.host}:${cfg.port}/${cfg.database}@${cfg.user}`;
    if (cachedRadiusPool && cachedRadiusPoolKey === key) return cachedRadiusPool;
    if (cachedRadiusPool) {
      void cachedRadiusPool.end().catch(() => undefined);
    }
    cachedRadiusPool = mysql.createPool({
      host: cfg.host,
      port: cfg.port,
      database: cfg.database,
      user: cfg.user,
      password: cfg.password,
      waitForConnections: true,
      connectionLimit: 4,
      connectTimeout: 3000,
    });
    cachedRadiusPoolKey = key;
    return cachedRadiusPool;
  }

  const RADIUS_USERNAME_RE = /^[a-zA-Z0-9._@-]{2,64}$/;
  const RADIUS_RATELIMIT_RE = /^([0-9]+)([kKmMgG]?)\/([0-9]+)([kKmMgG]?)$/;
  const RADIUS_POLICY_RE = /^[a-zA-Z0-9._-]{2,64}$/;
  const RADIUS_POOL_RE = /^[a-zA-Z0-9._-]{2,48}$/;
  const RADIUS_IPV4_RE = /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;

  const ALLOWED_RADIUS_VENDORS = new Set([
    'mikrotik',
    'huawei',
    'juniper',
    'cisco',
    'nokia',
    'zte',
    'ubiquiti',
    'pfsense',
    'ruijie',
    'h3c',
    'generic',
  ]);

  const MANAGED_RADIUS_REPLY_ATTRS = [
    'Mikrotik-Rate-Limit',
    'Huawei-Input-Peak-Rate',
    'Huawei-Output-Peak-Rate',
    'Huawei-Input-Average-Rate',
    'Huawei-Output-Average-Rate',
    'ERX-Ingress-Policy-Name',
    'ERX-Egress-Policy-Name',
    'Cisco-AVPair',
    'Alc-SLA-Prof-Str',
    'ZTE-Rate-Ctrl-Scr-Up',
    'ZTE-Rate-Ctrl-Scr-Down',
    'WISPr-Bandwidth-Max-Up',
    'WISPr-Bandwidth-Max-Down',
    'Filter-Id',
    'Framed-IP-Address',
    'Framed-Pool',
  ];

  function parseSpeedToBps(rawAmount: string, rawUnit: string): number | null {
    const n = Number(rawAmount);
    if (!Number.isFinite(n) || n <= 0) return null;
    const u = (rawUnit || 'M').toUpperCase();
    const mult = u === 'G' ? 1_000_000_000 : u === 'K' ? 1_000 : 1_000_000;
    const bps = Math.round(n * mult);
    if (bps <= 0 || bps > 100_000_000_000) return null;
    return bps;
  }

  function formatBpsShort(bps: number): string {
    if (!Number.isFinite(bps) || bps <= 0) return '';
    if (bps >= 1_000_000_000 && bps % 1_000_000_000 === 0) return `${bps / 1_000_000_000}G`;
    if (bps >= 1_000_000) return `${Math.round(bps / 1_000_000)}M`;
    if (bps >= 1_000) return `${Math.round(bps / 1_000)}K`;
    return String(bps);
  }

  function buildVendorReplyAttrs(
    vendor: string,
    rateOrPolicy: string
  ): { ok: true; attrs: Array<{ attribute: string; op: string; value: string }> } | { ok: false; error: string } {
    if (!rateOrPolicy) return { ok: true, attrs: [] };
    const rateMatch = RADIUS_RATELIMIT_RE.exec(rateOrPolicy);

    if (vendor === 'mikrotik') {
      if (!rateMatch) return { ok: false, error: 'MikroTik rate limit must look like 100M/100M or 50M/100M.' };
      return { ok: true, attrs: [{ attribute: 'Mikrotik-Rate-Limit', op: '=', value: rateOrPolicy }] };
    }

    if (vendor === 'juniper') {
      if (!RADIUS_POLICY_RE.test(rateOrPolicy)) return { ok: false, error: 'Juniper QoS policy name must be 2–64 chars (e.g. POL-100M).' };
      return {
        ok: true,
        attrs: [
          { attribute: 'ERX-Ingress-Policy-Name', op: '=', value: rateOrPolicy },
          { attribute: 'ERX-Egress-Policy-Name', op: '=', value: rateOrPolicy },
        ],
      };
    }

    if (vendor === 'cisco') {
      if (!RADIUS_POLICY_RE.test(rateOrPolicy)) return { ok: false, error: 'Cisco QoS policy name must be 2–64 chars (e.g. POL-100M).' };
      return {
        ok: true,
        attrs: [
          { attribute: 'Cisco-AVPair', op: '+=', value: `ip:sub-qos-policy-in=${rateOrPolicy}` },
          { attribute: 'Cisco-AVPair', op: '+=', value: `ip:sub-qos-policy-out=${rateOrPolicy}` },
        ],
      };
    }

    if (vendor === 'nokia') {
      if (!RADIUS_POLICY_RE.test(rateOrPolicy)) return { ok: false, error: 'Nokia SLA profile name must be 2–64 chars (e.g. SLA-100M).' };
      return { ok: true, attrs: [{ attribute: 'Alc-SLA-Prof-Str', op: '=', value: rateOrPolicy }] };
    }

    if (vendor === 'huawei') {
      if (!rateMatch) return { ok: false, error: 'Huawei speed must look like 100M/100M (converted to bps).' };
      const upBps = parseSpeedToBps(rateMatch[1], rateMatch[2]);
      const downBps = parseSpeedToBps(rateMatch[3], rateMatch[4]);
      if (!upBps || !downBps) return { ok: false, error: 'Speed value out of supported range.' };
      return {
        ok: true,
        attrs: [
          { attribute: 'Huawei-Input-Peak-Rate', op: '=', value: String(upBps) },
          { attribute: 'Huawei-Input-Average-Rate', op: '=', value: String(upBps) },
          { attribute: 'Huawei-Output-Peak-Rate', op: '=', value: String(downBps) },
          { attribute: 'Huawei-Output-Average-Rate', op: '=', value: String(downBps) },
        ],
      };
    }

    if (vendor === 'zte') {
      if (!rateMatch) return { ok: false, error: 'ZTE speed must look like 100M/100M (converted to kbps).' };
      const upBps = parseSpeedToBps(rateMatch[1], rateMatch[2]);
      const downBps = parseSpeedToBps(rateMatch[3], rateMatch[4]);
      if (!upBps || !downBps) return { ok: false, error: 'Speed value out of supported range.' };
      return {
        ok: true,
        attrs: [
          { attribute: 'ZTE-Rate-Ctrl-Scr-Up', op: '=', value: String(Math.round(upBps / 1000)) },
          { attribute: 'ZTE-Rate-Ctrl-Scr-Down', op: '=', value: String(Math.round(downBps / 1000)) },
        ],
      };
    }

    if (vendor === 'ubiquiti' || vendor === 'pfsense' || vendor === 'ruijie') {
      if (!rateMatch) return { ok: false, error: 'Rate limit must look like 100M/100M (converted to WISPr bps).' };
      const upBps = parseSpeedToBps(rateMatch[1], rateMatch[2]);
      const downBps = parseSpeedToBps(rateMatch[3], rateMatch[4]);
      if (!upBps || !downBps) return { ok: false, error: 'Speed value out of supported range.' };
      return {
        ok: true,
        attrs: [
          { attribute: 'WISPr-Bandwidth-Max-Up', op: '=', value: String(upBps) },
          { attribute: 'WISPr-Bandwidth-Max-Down', op: '=', value: String(downBps) },
        ],
      };
    }

    // h3c / generic: accept either Up/Down speed (WISPr bps) or policy name (Filter-Id)
    if (rateMatch) {
      const upBps = parseSpeedToBps(rateMatch[1], rateMatch[2]);
      const downBps = parseSpeedToBps(rateMatch[3], rateMatch[4]);
      if (!upBps || !downBps) return { ok: false, error: 'Speed value out of supported range.' };
      return {
        ok: true,
        attrs: [
          { attribute: 'WISPr-Bandwidth-Max-Up', op: '=', value: String(upBps) },
          { attribute: 'WISPr-Bandwidth-Max-Down', op: '=', value: String(downBps) },
        ],
      };
    }
    if (RADIUS_POLICY_RE.test(rateOrPolicy)) {
      return { ok: true, attrs: [{ attribute: 'Filter-Id', op: '=', value: rateOrPolicy }] };
    }
    return { ok: false, error: 'Enter speed like 100M/100M or a policy name like POL-100M.' };
  }

  app.get('/api/integrations/freeradius/overview', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to read live FreeRADIUS records.' });
      return;
    }

    const pool = getRadiusDbPool();
    if (!pool) {
      res.json({
        configured: false,
        online: false,
        message: 'Set RADIUS_DB_HOST, RADIUS_DB_USER, RADIUS_DB_PASSWORD, and RADIUS_DB_NAME in .env to manage live FreeRADIUS subscribers.',
        counts: { users: 0, activeSessions: 0, suspended: 0, nasClients: 0 },
        users: [],
        sessions: [],
        nasClients: [],
      });
      return;
    }

    const started = Date.now();
    try {
      const [checkRows] = await pool.query<mysql.RowDataPacket[]>(
        `SELECT username, attribute, value FROM radcheck WHERE attribute IN ('Cleartext-Password', 'Auth-Type', 'Simultaneous-Use') ORDER BY username ASC LIMIT 500`
      );
      const placeholders = MANAGED_RADIUS_REPLY_ATTRS.map(() => '?').join(',');
      const [replyRows] = await pool.query<mysql.RowDataPacket[]>(
        `SELECT username, attribute, value FROM radreply WHERE attribute IN (${placeholders}) LIMIT 1000`,
        MANAGED_RADIUS_REPLY_ATTRS
      );
      const [sessionRows] = await pool.query<mysql.RowDataPacket[]>(
        `SELECT username, nasipaddress, framedipaddress, callingstationid, acctstarttime, acctinputoctets, acctoutputoctets
         FROM radacct WHERE acctstoptime IS NULL ORDER BY acctstarttime DESC LIMIT 100`
      );

      let nasClients: Array<{ id: number; nasname: string; shortname: string; type: string }> = [];
      try {
        const [nasRows] = await pool.query<mysql.RowDataPacket[]>(
          `SELECT id, nasname, shortname, type FROM nas ORDER BY id ASC LIMIT 50`
        );
        nasClients = nasRows.map((r) => ({
          id: Number(r.id) || 0,
          nasname: String(r.nasname || ''),
          shortname: String(r.shortname || ''),
          type: String(r.type || 'other'),
        }));
      } catch {
        // nas table is optional when read_clients uses clients.d/
      }

      const metaMap = new Map<
        string,
        {
          vendor: string;
          rateLimit: string;
          framedIp: string;
          framedPool: string;
          hwUp?: number;
          hwDown?: number;
          zteUp?: number;
          zteDown?: number;
          wisprUp?: number;
          wisprDown?: number;
        }
      >();
      const getMeta = (uname: string) => {
        let m = metaMap.get(uname);
        if (!m) {
          m = { vendor: 'generic', rateLimit: '', framedIp: '', framedPool: '' };
          metaMap.set(uname, m);
        }
        return m;
      };

      for (const r of replyRows) {
        const uname = typeof r.username === 'string' ? r.username : '';
        const attr = String(r.attribute || '');
        const val = String(r.value || '');
        if (!uname) continue;
        const m = getMeta(uname);
        if (attr === 'Mikrotik-Rate-Limit') {
          m.vendor = 'mikrotik';
          m.rateLimit = val;
        } else if (attr === 'Huawei-Input-Peak-Rate') {
          m.vendor = 'huawei';
          m.hwUp = Number(val) || 0;
        } else if (attr === 'Huawei-Output-Peak-Rate') {
          m.vendor = 'huawei';
          m.hwDown = Number(val) || 0;
        } else if (attr === 'ZTE-Rate-Ctrl-Scr-Up') {
          m.vendor = 'zte';
          m.zteUp = Number(val) || 0;
        } else if (attr === 'ZTE-Rate-Ctrl-Scr-Down') {
          m.vendor = 'zte';
          m.zteDown = Number(val) || 0;
        } else if (attr === 'ERX-Ingress-Policy-Name') {
          m.vendor = 'juniper';
          m.rateLimit = val;
        } else if (attr === 'Cisco-AVPair' && val.startsWith('ip:sub-qos-policy-in=')) {
          m.vendor = 'cisco';
          m.rateLimit = val.replace('ip:sub-qos-policy-in=', '');
        } else if (attr === 'Alc-SLA-Prof-Str') {
          m.vendor = 'nokia';
          m.rateLimit = val;
        } else if (attr === 'WISPr-Bandwidth-Max-Up') {
          if (m.vendor === 'generic') m.vendor = 'wispr';
          m.wisprUp = Number(val) || 0;
        } else if (attr === 'WISPr-Bandwidth-Max-Down') {
          if (m.vendor === 'generic') m.vendor = 'wispr';
          m.wisprDown = Number(val) || 0;
        } else if (attr === 'Filter-Id' && !m.rateLimit) {
          m.rateLimit = val;
        } else if (attr === 'Framed-IP-Address') {
          m.framedIp = val;
        } else if (attr === 'Framed-Pool') {
          m.framedPool = val;
        }
      }

      for (const m of metaMap.values()) {
        if (!m.rateLimit && (m.hwUp || m.hwDown)) {
          m.rateLimit = `${formatBpsShort(m.hwUp || 0)}/${formatBpsShort(m.hwDown || 0)}`;
        } else if (!m.rateLimit && (m.zteUp || m.zteDown)) {
          m.rateLimit = `${formatBpsShort((m.zteUp || 0) * 1000)}/${formatBpsShort((m.zteDown || 0) * 1000)}`;
        } else if (!m.rateLimit && (m.wisprUp || m.wisprDown)) {
          m.rateLimit = `${formatBpsShort(m.wisprUp || 0)}/${formatBpsShort(m.wisprDown || 0)}`;
        }
      }

      const activeCountMap = new Map<string, number>();
      const sessions = sessionRows.map((s) => {
        const uname = String(s.username || '');
        activeCountMap.set(uname, (activeCountMap.get(uname) || 0) + 1);
        return {
          username: uname,
          nasIp: String(s.nasipaddress || ''),
          framedIp: String(s.framedipaddress || ''),
          callerMac: String(s.callingstationid || ''),
          startedAt: s.acctstarttime ? String(s.acctstarttime) : null,
          inputBytes: Number(s.acctinputoctets) || 0,
          outputBytes: Number(s.acctoutputoctets) || 0,
        };
      });

      const userMap = new Map<
        string,
        {
          username: string;
          vendor: string;
          rateLimit: string;
          framedIp: string;
          framedPool: string;
          simultaneousUse: number | null;
          suspended: boolean;
          activeSessions: number;
        }
      >();
      for (const r of checkRows) {
        const uname = String(r.username || '');
        if (!uname) continue;
        const meta = metaMap.get(uname);
        const existing = userMap.get(uname) || {
          username: uname,
          vendor: meta?.vendor || 'generic',
          rateLimit: meta?.rateLimit || '',
          framedIp: meta?.framedIp || '',
          framedPool: meta?.framedPool || '',
          simultaneousUse: null,
          suspended: false,
          activeSessions: activeCountMap.get(uname) || 0,
        };
        if (String(r.attribute) === 'Auth-Type' && String(r.value).toLowerCase() === 'reject') {
          existing.suspended = true;
        } else if (String(r.attribute) === 'Simultaneous-Use') {
          const parsedSim = Number(r.value);
          if (Number.isFinite(parsedSim) && parsedSim > 0) existing.simultaneousUse = parsedSim;
        }
        userMap.set(uname, existing);
      }

      const users = Array.from(userMap.values()).sort((a, b) => a.username.localeCompare(b.username));
      const suspendedCount = users.filter((u) => u.suspended).length;
      res.json({
        configured: true,
        online: true,
        latencyMs: Date.now() - started,
        message: `Connected to live FreeRADIUS MariaDB (${users.length} user(s), ${sessions.length} active session(s)).`,
        counts: {
          users: users.length,
          activeSessions: sessions.length,
          suspended: suspendedCount,
          nasClients: nasClients.length,
        },
        users,
        sessions,
        nasClients,
      });
    } catch {
      res.status(502).json({
        configured: true,
        online: false,
        latencyMs: Date.now() - started,
        message: 'Could not query FreeRADIUS MariaDB. Verify RADIUS_DB_* credentials, MariaDB service, and firewall.',
        counts: { users: 0, activeSessions: 0, suspended: 0, nasClients: 0 },
        users: [],
        sessions: [],
        nasClients: [],
      });
    }
  });

  app.post('/api/integrations/freeradius/users', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to manage FreeRADIUS users.' });
      return;
    }
    const sessionCtx = extractBearerSession(req);
    if (sessionCtx && sessionCtx.session.role === 'viewer') {
      res.status(403).json({ error: 'Viewer role cannot modify FreeRADIUS subscribers.' });
      return;
    }
    const pool = getRadiusDbPool();
    if (!pool) {
      res.status(400).json({ error: 'FreeRADIUS MariaDB is not configured in .env.' });
      return;
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const vendorRaw = typeof req.body?.vendor === 'string' ? req.body.vendor.trim().toLowerCase() : 'mikrotik';
    const vendor = ALLOWED_RADIUS_VENDORS.has(vendorRaw) ? vendorRaw : 'generic';
    const rateLimit = typeof req.body?.rateLimit === 'string' ? req.body.rateLimit.trim() : '';
    const framedIp = typeof req.body?.framedIp === 'string' ? req.body.framedIp.trim() : '';
    const framedPool = typeof req.body?.framedPool === 'string' ? req.body.framedPool.trim() : '';
    const simUseRaw = req.body?.simultaneousUse;
    const simultaneousUse =
      simUseRaw === '' || simUseRaw === null || simUseRaw === undefined
        ? null
        : Number(simUseRaw);

    if (!RADIUS_USERNAME_RE.test(username)) {
      res.status(400).json({ error: 'Username must be 2–64 chars (letters, numbers, ., _, @, -).' });
      return;
    }
    if (password.length < 4 || password.length > 128) {
      res.status(400).json({ error: 'PPPoE password must be between 4 and 128 characters.' });
      return;
    }
    if (framedIp && !RADIUS_IPV4_RE.test(framedIp)) {
      res.status(400).json({ error: 'Static IP must be a valid IPv4 address (e.g. 100.64.1.25).' });
      return;
    }
    if (framedPool && !RADIUS_POOL_RE.test(framedPool)) {
      res.status(400).json({ error: 'IP Pool name must be 2–48 chars (letters, numbers, ., _, -).' });
      return;
    }
    if (simultaneousUse !== null && (!Number.isInteger(simultaneousUse) || simultaneousUse < 1 || simultaneousUse > 100)) {
      res.status(400).json({ error: 'Simultaneous-Use must be a whole number between 1 and 100.' });
      return;
    }

    const compiled = buildVendorReplyAttrs(vendor, rateLimit);
    if (!compiled.ok) {
      res.status(400).json({ error: compiled.error });
      return;
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.execute(
        `DELETE FROM radcheck WHERE username = ? AND attribute IN ('Cleartext-Password', 'Simultaneous-Use')`,
        [username]
      );
      await conn.execute(
        `INSERT INTO radcheck (username, attribute, op, value) VALUES (?, 'Cleartext-Password', ':=', ?)`,
        [username, password]
      );
      if (simultaneousUse !== null) {
        await conn.execute(
          `INSERT INTO radcheck (username, attribute, op, value) VALUES (?, 'Simultaneous-Use', ':=', ?)`,
          [username, String(simultaneousUse)]
        );
      }

      const placeholders = MANAGED_RADIUS_REPLY_ATTRS.map(() => '?').join(',');
      await conn.execute(
        `DELETE FROM radreply WHERE username = ? AND attribute IN (${placeholders})`,
        [username, ...MANAGED_RADIUS_REPLY_ATTRS]
      );
      for (const a of compiled.attrs) {
        await conn.execute(
          `INSERT INTO radreply (username, attribute, op, value) VALUES (?, ?, ?, ?)`,
          [username, a.attribute, a.op, a.value]
        );
      }
      if (framedIp) {
        await conn.execute(
          `INSERT INTO radreply (username, attribute, op, value) VALUES (?, 'Framed-IP-Address', '=', ?)`,
          [username, framedIp]
        );
      }
      if (framedPool) {
        await conn.execute(
          `INSERT INTO radreply (username, attribute, op, value) VALUES (?, 'Framed-Pool', '=', ?)`,
          [username, framedPool]
        );
      }
      await conn.commit();
      res.json({
        ok: true,
        message: `Saved FreeRADIUS user "${username}" [${vendor.toUpperCase()}${rateLimit ? ` · ${rateLimit}` : ''}].`,
      });
    } catch {
      await conn.rollback().catch(() => undefined);
      res.status(500).json({ error: 'Failed to save subscriber inside FreeRADIUS MariaDB.' });
    } finally {
      conn.release();
    }
  });

  app.post('/api/integrations/freeradius/users/status', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to update FreeRADIUS subscriber status.' });
      return;
    }
    const sessionCtx = extractBearerSession(req);
    if (sessionCtx && sessionCtx.session.role === 'viewer') {
      res.status(403).json({ error: 'Viewer role cannot suspend or activate subscribers.' });
      return;
    }
    const pool = getRadiusDbPool();
    if (!pool) {
      res.status(400).json({ error: 'FreeRADIUS MariaDB is not configured in .env.' });
      return;
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const suspended = Boolean(req.body?.suspended);
    if (!RADIUS_USERNAME_RE.test(username)) {
      res.status(400).json({ error: 'Invalid FreeRADIUS username.' });
      return;
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.execute(
        `DELETE FROM radcheck WHERE username = ? AND attribute = 'Auth-Type'`,
        [username]
      );
      if (suspended) {
        await conn.execute(
          `INSERT INTO radcheck (username, attribute, op, value) VALUES (?, 'Auth-Type', ':=', 'Reject')`,
          [username]
        );
      }
      await conn.commit();
      res.json({
        ok: true,
        message: suspended
          ? `Suspended "${username}" (Auth-Type := Reject).`
          : `Activated "${username}".`,
      });
    } catch {
      await conn.rollback().catch(() => undefined);
      res.status(500).json({ error: 'Failed to update subscriber status in FreeRADIUS MariaDB.' });
    } finally {
      conn.release();
    }
  });

  app.delete('/api/integrations/freeradius/users/:username', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to delete FreeRADIUS users.' });
      return;
    }
    const sessionCtx = extractBearerSession(req);
    if (sessionCtx && sessionCtx.session.role === 'viewer') {
      res.status(403).json({ error: 'Viewer role cannot delete FreeRADIUS subscribers.' });
      return;
    }
    const pool = getRadiusDbPool();
    if (!pool) {
      res.status(400).json({ error: 'FreeRADIUS MariaDB is not configured in .env.' });
      return;
    }

    const username = typeof req.params?.username === 'string' ? req.params.username.trim() : '';
    if (!RADIUS_USERNAME_RE.test(username)) {
      res.status(400).json({ error: 'Invalid FreeRADIUS username.' });
      return;
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.execute(`DELETE FROM radcheck WHERE username = ?`, [username]);
      await conn.execute(`DELETE FROM radreply WHERE username = ?`, [username]);
      await conn.execute(`DELETE FROM radusergroup WHERE username = ?`, [username]);
      await conn.commit();
      res.json({ ok: true, message: `Deleted "${username}" from FreeRADIUS MariaDB.` });
    } catch {
      await conn.rollback().catch(() => undefined);
      res.status(500).json({ error: 'Failed to delete subscriber from FreeRADIUS MariaDB.' });
    } finally {
      conn.release();
    }
  });

  // --- Connected Field Portal URLs & Login Page Branding API ---
  const PORTAL_ID_SET = new Set([
    'admin',
    'client',
    'billing',
    'noc',
    'field',
    'reseller',
    'tr069',
    'iptv',
    'cctv',
    'hr',
  ]);
  const PORTAL_HEX_RE = /^#[0-9a-fA-F]{6}$/;
  const PORTAL_HTTPS_URL_RE = /^https:\/\/[a-zA-Z0-9.-]+(:[0-9]{1,5})?(\/.*)?$/;
  const PORTAL_CONFIGS_FILE = path.resolve(__dirname, '.portal-configs.json');

  type ServerPortalConfig = {
    portalId: string;
    enabled: boolean;
    brandName: string;
    tagline: string;
    heading: string;
    subtitle: string;
    buttonLabel: string;
    supportText: string;
    footerNote: string;
    logoUrl: string;
    bgImageUrl: string;
    primaryColor: string;
    accentColor: string;
    surfaceColor: string;
    themeMode: 'light' | 'dark';
    cardStyle: 'minimal' | 'centered-card' | 'split';
    showGoogleAuth: boolean;
    showPasswordAuth: boolean;
    showPortalLinks: boolean;
    updatedAt: string;
    updatedByUid: string;
  };

  function loadServerPortalConfigs(): Record<string, ServerPortalConfig> {
    try {
      if (!fs.existsSync(PORTAL_CONFIGS_FILE)) return {};
      const parsed = JSON.parse(fs.readFileSync(PORTAL_CONFIGS_FILE, 'utf8'));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
      return parsed as Record<string, ServerPortalConfig>;
    } catch {
      return {};
    }
  }

  let serverPortalConfigs: Record<string, ServerPortalConfig> = loadServerPortalConfigs();

  function persistServerPortalConfigs(): void {
    try {
      fs.writeFileSync(PORTAL_CONFIGS_FILE, JSON.stringify(serverPortalConfigs, null, 2), 'utf8');
    } catch {
      // Ignore read-only filesystem errors; in-memory state stays live.
    }
  }

  function sanitizeServerPortalUrl(val: unknown): string | null {
    if (typeof val !== 'string') return '';
    const trimmed = val.trim();
    if (!trimmed) return '';
    if (trimmed.length > 400) return null;
    if (!PORTAL_HTTPS_URL_RE.test(trimmed)) return null;
    try {
      const u = new URL(trimmed);
      if (u.protocol !== 'https:' || u.username || u.password) return null;
      return trimmed;
    } catch {
      return null;
    }
  }

  function validateServerPortalConfigPayload(
    portalId: string,
    raw: Record<string, unknown>,
    actor: string
  ): { ok: true; value: ServerPortalConfig } | { ok: false; error: string } {
    if (!PORTAL_ID_SET.has(portalId)) {
      return { ok: false, error: 'Unknown portal ID.' };
    }
    const brandName = typeof raw.brandName === 'string' ? raw.brandName.trim().slice(0, 60) : '';
    const heading = typeof raw.heading === 'string' ? raw.heading.trim().slice(0, 80) : '';
    const buttonLabel = typeof raw.buttonLabel === 'string' ? raw.buttonLabel.trim().slice(0, 50) : '';
    if (!brandName || !heading || !buttonLabel) {
      return { ok: false, error: 'Brand name, heading, and button label are required.' };
    }
    const logoUrl = sanitizeServerPortalUrl(raw.logoUrl);
    const bgImageUrl = sanitizeServerPortalUrl(raw.bgImageUrl);
    if (logoUrl === null || bgImageUrl === null) {
      return { ok: false, error: 'Logo and background image URLs must use https:// (max 400 chars).' };
    }
    const primaryColor = typeof raw.primaryColor === 'string' ? raw.primaryColor.trim() : '';
    const accentColor = typeof raw.accentColor === 'string' ? raw.accentColor.trim() : '';
    const surfaceColor = typeof raw.surfaceColor === 'string' ? raw.surfaceColor.trim() : '';
    if (
      !PORTAL_HEX_RE.test(primaryColor) ||
      !PORTAL_HEX_RE.test(accentColor) ||
      !PORTAL_HEX_RE.test(surfaceColor)
    ) {
      return { ok: false, error: 'Colors must be 6-digit hex values (e.g. #2a6254).' };
    }
    const themeMode = raw.themeMode === 'dark' ? 'dark' : 'light';
    const cardStyle =
      raw.cardStyle === 'centered-card' || raw.cardStyle === 'split' ? raw.cardStyle : 'minimal';

    return {
      ok: true,
      value: {
        portalId,
        enabled: raw.enabled !== false,
        brandName,
        tagline: typeof raw.tagline === 'string' ? raw.tagline.trim().slice(0, 60) : '',
        heading,
        subtitle: typeof raw.subtitle === 'string' ? raw.subtitle.trim().slice(0, 220) : '',
        buttonLabel,
        supportText: typeof raw.supportText === 'string' ? raw.supportText.trim().slice(0, 120) : '',
        footerNote: typeof raw.footerNote === 'string' ? raw.footerNote.trim().slice(0, 220) : '',
        logoUrl,
        bgImageUrl,
        primaryColor: primaryColor.toLowerCase(),
        accentColor: accentColor.toLowerCase(),
        surfaceColor: surfaceColor.toLowerCase(),
        themeMode,
        cardStyle,
        showGoogleAuth: raw.showGoogleAuth !== false,
        showPasswordAuth: raw.showPasswordAuth !== false,
        showPortalLinks: raw.showPortalLinks !== false,
        updatedAt: new Date().toISOString(),
        updatedByUid: actor.slice(0, 128),
      },
    };
  }

  async function requireSuperAdminForPortal(
    req: express.Request
  ): Promise<{ ok: true; actor: string } | { ok: false; status: number; error: string }> {
    const sessionCtx = extractBearerSession(req);
    if (sessionCtx) {
      if (sessionCtx.session.role !== 'super_admin') {
        return {
          ok: false,
          status: 403,
          error: 'Only Super Admin can customize portal login pages.',
        };
      }
      return { ok: true, actor: sessionCtx.session.username };
    }
    const firebaseHeader = req.headers['x-firebase-id-token'];
    const idToken = typeof firebaseHeader === 'string' ? firebaseHeader.trim() : '';
    if (idToken) {
      const owner = await verifyOwnerFirebaseToken(idToken);
      if (owner.ok) {
        return { ok: true, actor: owner.email };
      }
      return {
        ok: false,
        status: 403,
        error: 'Only the workspace Super Admin can customize portal login pages.',
      };
    }
    return { ok: false, status: 401, error: 'Sign in as Super Admin to customize login pages.' };
  }

  app.get('/api/portal-configs', (_req, res) => {
    res.json({ configs: serverPortalConfigs });
  });

  app.put('/api/portal-configs/:portalId', async (req, res) => {
    const authCheck = await requireSuperAdminForPortal(req);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }
    const portalId = typeof req.params?.portalId === 'string' ? req.params.portalId.trim().toLowerCase() : '';
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const validated = validateServerPortalConfigPayload(portalId, body, authCheck.actor);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }
    serverPortalConfigs[portalId] = validated.value;
    persistServerPortalConfigs();
    res.json({ ok: true, config: validated.value });
  });

  app.delete('/api/portal-configs/:portalId', async (req, res) => {
    const authCheck = await requireSuperAdminForPortal(req);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }
    const portalId = typeof req.params?.portalId === 'string' ? req.params.portalId.trim().toLowerCase() : '';
    if (!PORTAL_ID_SET.has(portalId)) {
      res.status(400).json({ error: 'Unknown portal ID.' });
      return;
    }
    delete serverPortalConfigs[portalId];
    persistServerPortalConfigs();
    res.json({ ok: true });
  });

  // --- Customizable View/Add/Edit/Delete Access Matrix API ---
  const ACCESS_MATRIX_FILE = path.resolve(__dirname, '.access-matrix.json');
  const MAX_MATRIX_JSON_CHARS = 24000;

  type ServerAccessMatrix = {
    roles: Record<string, Record<string, { view: boolean; add: boolean; edit: boolean; delete: boolean }>> | null;
    userOverrides: Record<string, unknown>;
    updatedAt: string | null;
    updatedBy: string | null;
  };

  function loadServerAccessMatrix(): ServerAccessMatrix {
    try {
      if (!fs.existsSync(ACCESS_MATRIX_FILE)) {
        return { roles: null, userOverrides: {}, updatedAt: null, updatedBy: null };
      }
      const parsed = JSON.parse(fs.readFileSync(ACCESS_MATRIX_FILE, 'utf8'));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { roles: null, userOverrides: {}, updatedAt: null, updatedBy: null };
      }
      return {
        roles: parsed.roles && typeof parsed.roles === 'object' ? parsed.roles : null,
        userOverrides:
          parsed.userOverrides && typeof parsed.userOverrides === 'object' && !Array.isArray(parsed.userOverrides)
            ? parsed.userOverrides
            : {},
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
        updatedBy: typeof parsed.updatedBy === 'string' ? parsed.updatedBy : null,
      };
    } catch {
      return { roles: null, userOverrides: {}, updatedAt: null, updatedBy: null };
    }
  }

  let serverAccessMatrix: ServerAccessMatrix = loadServerAccessMatrix();

  function persistServerAccessMatrix(): void {
    try {
      fs.writeFileSync(ACCESS_MATRIX_FILE, JSON.stringify(serverAccessMatrix, null, 2), 'utf8');
    } catch {
      // Ignore read-only filesystem errors
    }
  }

  app.get('/api/access-matrix', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to read access privilege matrix.' });
      return;
    }
    res.json({ matrix: serverAccessMatrix });
  });

  app.put('/api/access-matrix', async (req, res) => {
    const authCheck = await requireSuperAdminForPortal(req);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const rolesRaw = body.roles;
    const usersRaw = body.userOverrides;

    if (rolesRaw && (typeof rolesRaw !== 'object' || Array.isArray(rolesRaw))) {
      res.status(400).json({ error: 'Invalid roles matrix payload.' });
      return;
    }
    if (usersRaw && (typeof usersRaw !== 'object' || Array.isArray(usersRaw))) {
      res.status(400).json({ error: 'Invalid userOverrides payload.' });
      return;
    }

    const nextRoles = rolesRaw ? (rolesRaw as ServerAccessMatrix['roles']) : serverAccessMatrix.roles;
    const nextUsers = usersRaw ? (usersRaw as Record<string, unknown>) : serverAccessMatrix.userOverrides;

    const rolesJson = JSON.stringify(nextRoles ?? {});
    const usersJson = JSON.stringify(nextUsers ?? {});
    if (rolesJson.length > MAX_MATRIX_JSON_CHARS || usersJson.length > MAX_MATRIX_JSON_CHARS) {
      res.status(400).json({ error: 'Access matrix payload exceeds allowed size limit.' });
      return;
    }

    serverAccessMatrix = {
      roles: nextRoles,
      userOverrides: nextUsers,
      updatedAt: new Date().toISOString(),
      updatedBy: authCheck.actor.slice(0, 128),
    };
    persistServerAccessMatrix();
    res.json({ ok: true, matrix: serverAccessMatrix });
  });

  // ---------------------------------------------------------------------------
  // Graylog-Style PPPoE / DHCP / Static Subscriber Activity & NAT Log Store
  // ---------------------------------------------------------------------------
  const MAX_SUBSCRIBER_LOGS = 2000;
  const SUBSCRIBER_LOGS_FILE = path.resolve(__dirname, '.subscriber-logs.json');
  const ALLOWED_LOG_ACCESS = new Set(['PPPoE', 'DHCP', 'Static']);
  const ALLOWED_LOG_EVENTS = new Set([
    'SESSION_START',
    'SESSION_STOP',
    'DHCP_LEASE',
    'STATIC_BIND',
    'NAT_TRANSLATE',
    'DNS_QUERY',
    'APP_USAGE',
    'AUTH_FAIL',
    'QUOTA_ALERT',
  ]);
  const ALLOWED_LOG_SEVERITIES = new Set(['INFO', 'NOTICE', 'WARN', 'ALERT']);

  interface ServerSubscriberLog {
    id: string;
    timestamp: string;
    accessType: 'PPPoE' | 'DHCP' | 'Static';
    eventType:
      | 'SESSION_START'
      | 'SESSION_STOP'
      | 'DHCP_LEASE'
      | 'STATIC_BIND'
      | 'NAT_TRANSLATE'
      | 'DNS_QUERY'
      | 'APP_USAGE'
      | 'AUTH_FAIL'
      | 'QUOTA_ALERT';
    severity: 'INFO' | 'NOTICE' | 'WARN' | 'ALERT';
    username: string;
    mac: string;
    ontSerial: string;
    nasRouter: string;
    vlan: number;
    interfaceName: string;
    privateIp: string;
    publicIp: string;
    srcPort: number;
    dstIp: string;
    dstPort: number;
    protocol: string;
    domain: string;
    serviceCategory: string;
    bytesUp: number;
    bytesDown: number;
    sessionId: string;
    message: string;
    source: 'live';
  }

  let serverSubscriberLogs: ServerSubscriberLog[] = (() => {
    try {
      if (!fs.existsSync(SUBSCRIBER_LOGS_FILE)) return [];
      const parsed = JSON.parse(fs.readFileSync(SUBSCRIBER_LOGS_FILE, 'utf8'));
      return Array.isArray(parsed) ? parsed.slice(0, MAX_SUBSCRIBER_LOGS) : [];
    } catch {
      return [];
    }
  })();

  let logPersistTimer: ReturnType<typeof setTimeout> | null = null;
  function schedulePersistSubscriberLogs() {
    if (logPersistTimer) return;
    logPersistTimer = setTimeout(() => {
      logPersistTimer = null;
      try {
        fs.writeFileSync(
          SUBSCRIBER_LOGS_FILE,
          JSON.stringify(serverSubscriberLogs.slice(0, MAX_SUBSCRIBER_LOGS)),
          'utf8'
        );
      } catch {
        // Non-fatal persistence failure on read-only containers
      }
    }, 600);
  }

  function safeStr(val: unknown, maxLen: number, fallback = ''): string {
    if (typeof val !== 'string') return fallback;
    return val.replace(/[\r\n\0]/g, ' ').trim().slice(0, maxLen);
  }

  function safeInt(val: unknown, min: number, max: number, fallback = 0): number {
    const num = Number(val);
    if (!Number.isFinite(num)) return fallback;
    return Math.min(Math.max(Math.trunc(num), min), max);
  }

  function sanitizeIncomingLog(raw: unknown): ServerSubscriberLog | null {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const obj = raw as Record<string, unknown>;
    const accessRaw = safeStr(obj.accessType, 16, 'PPPoE');
    const accessType = (ALLOWED_LOG_ACCESS.has(accessRaw) ? accessRaw : 'PPPoE') as ServerSubscriberLog['accessType'];
    const eventRaw = safeStr(obj.eventType, 32, 'NAT_TRANSLATE').toUpperCase();
    const eventType = (ALLOWED_LOG_EVENTS.has(eventRaw) ? eventRaw : 'NAT_TRANSLATE') as ServerSubscriberLog['eventType'];
    const sevRaw = safeStr(obj.severity, 16, 'INFO').toUpperCase();
    const severity = (ALLOWED_LOG_SEVERITIES.has(sevRaw) ? sevRaw : 'INFO') as ServerSubscriberLog['severity'];
    const username = safeStr(obj.username, 96);
    if (!username) return null;

    const rawTs = safeStr(obj.timestamp, 40);
    const parsedTs = rawTs && !Number.isNaN(Date.parse(rawTs)) ? new Date(rawTs).toISOString() : new Date().toISOString();

    return {
      id: `live-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      timestamp: parsedTs,
      accessType,
      eventType,
      severity,
      username,
      mac: safeStr(obj.mac, 32, '00:00:00:00:00:00'),
      ontSerial: safeStr(obj.ontSerial, 48, '-'),
      nasRouter: safeStr(obj.nasRouter, 64, 'BNG-01'),
      vlan: safeInt(obj.vlan, 0, 4094, 100),
      interfaceName: safeStr(obj.interfaceName, 64, 'vlan100-pppoe'),
      privateIp: safeStr(obj.privateIp, 45, '0.0.0.0'),
      publicIp: safeStr(obj.publicIp, 45, '0.0.0.0'),
      srcPort: safeInt(obj.srcPort, 0, 65535, 0),
      dstIp: safeStr(obj.dstIp, 45, '0.0.0.0'),
      dstPort: safeInt(obj.dstPort, 0, 65535, 0),
      protocol: safeStr(obj.protocol, 12, 'TCP').toUpperCase(),
      domain: safeStr(obj.domain, 160, ''),
      serviceCategory: safeStr(obj.serviceCategory, 48, 'Web / HTTPS'),
      bytesUp: safeInt(obj.bytesUp, 0, 1_000_000_000_000, 0),
      bytesDown: safeInt(obj.bytesDown, 0, 1_000_000_000_000, 0),
      sessionId: safeStr(obj.sessionId, 64, `sid-${crypto.randomBytes(3).toString('hex')}`),
      message: safeStr(obj.message, 320, `${accessType} ${eventType} logged for ${username}`),
      source: 'live',
    };
  }

  function hasValidIngestToken(req: express.Request): boolean {
    const expected = (process.env.SYSLOG_INGEST_TOKEN || '').trim();
    if (!expected || expected.length < 16) return false;
    const rawHeader = req.headers['x-log-ingest-token'];
    const provided = typeof rawHeader === 'string' ? rawHeader.trim() : '';
    if (!provided) return false;
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(provided, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  app.get('/api/logs/graylog-status', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to view log pipeline status.' });
      return;
    }
    res.json({
      ingestConfigured: Boolean((process.env.SYSLOG_INGEST_TOKEN || '').trim().length >= 16),
      graylogConfigured: Boolean((process.env.GRAYLOG_API_URL || '').trim()),
      liveCount: serverSubscriberLogs.length,
    });
  });

  app.get('/api/logs/subscribers', async (req, res) => {
    const caller = await verifyProtectedCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: 'Sign in first to read subscriber activity logs.' });
      return;
    }
    const limit = safeInt(req.query.limit, 1, 500, 250);
    const sinceMinutes = safeInt(req.query.sinceMinutes, 0, 10080, 0);
    const cutoffMs = sinceMinutes > 0 ? Date.now() - sinceMinutes * 60_000 : 0;

    const filtered = serverSubscriberLogs.filter((entry) => {
      if (cutoffMs > 0 && Date.parse(entry.timestamp) < cutoffMs) return false;
      return true;
    });

    res.json({
      ok: true,
      ingestConfigured: Boolean((process.env.SYSLOG_INGEST_TOKEN || '').trim().length >= 16),
      graylogConfigured: Boolean((process.env.GRAYLOG_API_URL || '').trim()),
      total: filtered.length,
      logs: filtered.slice(0, limit),
    });
  });

  app.post('/api/logs/ingest', async (req, res) => {
    const tokenOk = hasValidIngestToken(req);
    if (!tokenOk) {
      const caller = await verifyProtectedCaller(req);
      if (!caller.ok) {
        res.status(401).json({
          error: 'Provide a valid operator session or X-Log-Ingest-Token header.',
        });
        return;
      }
      const sessionCtx = extractBearerSession(req);
      if (sessionCtx && sessionCtx.session.role === 'viewer') {
        res.status(403).json({ error: 'Viewer role cannot ingest subscriber logs.' });
        return;
      }
    }

    const rawItems = Array.isArray(req.body?.logs)
      ? req.body.logs
      : Array.isArray(req.body)
        ? req.body
        : [req.body];

    if (rawItems.length === 0 || rawItems.length > 100) {
      res.status(400).json({ error: 'Send between 1 and 100 log entries per request.' });
      return;
    }

    const accepted: ServerSubscriberLog[] = [];
    for (const item of rawItems) {
      const clean = sanitizeIncomingLog(item);
      if (clean) accepted.push(clean);
    }

    if (accepted.length === 0) {
      res.status(400).json({ error: 'No valid log entries found (username is required).' });
      return;
    }

    serverSubscriberLogs = [...accepted.reverse(), ...serverSubscriberLogs].slice(0, MAX_SUBSCRIBER_LOGS);
    schedulePersistSubscriberLogs();
    res.status(201).json({
      ok: true,
      accepted: accepted.length,
      total: serverSubscriberLogs.length,
    });
  });

  app.delete('/api/logs/subscribers', async (req, res) => {
    const authCheck = await requireSuperAdminForPortal(req);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }
    const cleared = serverSubscriberLogs.length;
    serverSubscriberLogs = [];
    schedulePersistSubscriberLogs();
    res.json({ ok: true, cleared });
  });

  // Public downloadable 6-page Easy Install, Configure & Go-Live PDF handbook
  let cachedLiveGuidePdf: Buffer | null = null;
  app.get('/api/guides/live-guide.pdf', (_req, res) => {
    try {
      if (!cachedLiveGuidePdf) {
        const doc = buildLiveGuidePdfDoc();
        cachedLiveGuidePdf = Buffer.from(doc.output('arraybuffer'));
      }
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${LIVE_GUIDE_FILENAME}"`
      );
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(cachedLiveGuidePdf);
    } catch (err) {
      console.error('Failed to generate live guide PDF:', err);
      res.status(500).json({ error: 'Unable to generate PDF guide.' });
    }
  });

  // Public downloadable ready-to-use XAMPP Apache configs (static, zero secrets)
  app.get('/api/guides/xampp-httpd.conf', (_req, res) => {
    const filePath = path.resolve(__dirname, 'xampp-config', 'httpd.conf');
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'httpd.conf not found.' });
      return;
    }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="httpd.conf"');
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(filePath);
  });

  app.get('/api/guides/xampp-httpd-vhosts.conf', (_req, res) => {
    const filePath = path.resolve(__dirname, 'xampp-config', 'httpd-vhosts.conf');
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'httpd-vhosts.conf not found.' });
      return;
    }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="httpd-vhosts.conf"');
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(filePath);
  });

  app.get('/api/guides/one-shot-ubuntu.sh', (_req, res) => {
    const filePath = path.resolve(__dirname, 'one-shot-ubuntu.sh');
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'one-shot-ubuntu.sh not found.' });
      return;
    }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="one-shot-ubuntu.sh"');
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(filePath);
  });

  // Ensure unknown /api/* routes always return JSON 404 instead of SPA HTML
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Mount Vite Dev Middleware or Static Production Build
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: false,
        hmr: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : undefined,
      },
      appType: 'spa',
    });

    // Serve a WebSocket-free Vite client shim in dev so CSS injection and import.meta.hot
    // work cleanly without opening a failing HMR WebSocket on port 24678.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay {}
`);
    });

    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OptiRoute Console server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
