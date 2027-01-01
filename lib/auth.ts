import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { headers } from 'next/headers';
import { z } from 'zod';
import { db, HttpError, failed } from './server';
import { AccountUser, AVATAR_COLORS } from './auth-types';

const SESSION_SECONDS = 30 * 24 * 60 * 60;
const SCRYPT = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const DUMMY_HASH = `scrypt-v1$${'0'.repeat(32)}$${'0'.repeat(64)}`;
export const usernameSchema = z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,24}$/, '用户名须为 3–24 位字母、数字或下划线');
export const passwordSchema = z.string().min(12, '密码至少需要 12 个字符').max(128, '密码最多 128 个字符');

type UserRow = Record<string, unknown> & { id: string; username: string; name: string; bio: string; avatar_color: string; password_hash: string; recovery_hash: string };
export type SessionUser = AccountUser & { userId: string; displayName: string };

export function publicUser(row: Record<string, unknown>): AccountUser {
  return { id: String(row.id), username: String(row.username), name: String(row.name), bio: String(row.bio || ''), avatarColor: String(row.avatarColor || row.avatar_color || AVATAR_COLORS[0]) };
}

export function hashSecret(value: string) { return createHash('sha256').update(value).digest('hex'); }

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  return `scrypt-v1$${salt}$${scryptSync(password, Buffer.from(salt, 'hex'), 32, SCRYPT).toString('hex')}`;
}

export function verifyPassword(password: string, stored: string | null | undefined) {
  const valid = /^scrypt-v1\$[a-f0-9]{32}\$[a-f0-9]{64}$/.test(stored || '');
  const [, salt, expected] = (valid ? stored! : DUMMY_HASH).split('$');
  const actual = scryptSync(password, Buffer.from(salt, 'hex'), 32, SCRYPT);
  return timingSafeEqual(actual, Buffer.from(expected, 'hex')) && valid;
}

export function recoveryCode() { return randomBytes(24).toString('hex').toUpperCase().match(/.{6}/g)!.join('-'); }
export function recoveryHash(value: string) { return hashSecret(value.replace(/[\s-]/g, '').toUpperCase()); }
export const recoverySchema = z.string().trim().min(1).max(100);

function localHost(value: string) { return /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(value); }
function cookieName(req?: Request, h?: Headers) {
  const host = req ? new URL(req.url).host : h?.get('host') || '';
  return localHost(host) ? 'folio_session' : '__Host-folio_session';
}

async function sessionToken(req?: Request) {
  const h = req?.headers ?? await headers();
  const name = cookieName(req, h);
  const cookie = (h.get('cookie') || '').split(';').map(s => s.trim()).find(s => s.startsWith(`${name}=`));
  const value = cookie?.slice(name.length + 1);
  return value && /^[a-f0-9]{64}$/.test(value) ? value : null;
}

export async function getUser(req?: Request): Promise<SessionUser | null> {
  const token = await sessionToken(req);
  if (!token) return null;
  const row = await db().prepare('SELECT u.id,u.username,u.name,u.bio,u.avatar_color FROM auth_sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?')
    .bind(hashSecret(token), Date.now()).first<UserRow>();
  if (!row) return null;
  return { ...publicUser(row), userId: row.id, displayName: row.name };
}

export function assertSameOrigin(req: Request) {
  const origin = req.headers.get('origin');
  if ((origin && origin !== new URL(req.url).origin) || req.headers.get('sec-fetch-site') === 'cross-site') {
    throw new HttpError(403, '请求来源不匹配，请返回网站重试');
  }
}

export async function readAuthBody(req: Request) {
  assertSameOrigin(req);
  if (!req.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw new HttpError(415, '请使用 JSON 请求');
  if (Number(req.headers.get('content-length') || 0) > 8192) throw new HttpError(413, '提交内容过长');
  const reader = req.body?.getReader();
  if (!reader) throw new HttpError(400, '请填写完整信息');
  const parts: Uint8Array[] = []; let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 8192) { await reader.cancel(); throw new HttpError(413, '提交内容过长'); }
      parts.push(value);
    }
  } finally { reader.releaseLock(); }
  const body = new Uint8Array(total); let offset = 0;
  for (const part of parts) { body.set(part, offset); offset += part.length; }
  try { return JSON.parse(new TextDecoder().decode(body)) as unknown; }
  catch { throw new HttpError(400, '提交内容格式不正确'); }
}

async function takeRateSlot(key: string, limit: number, period: number) {
  const now = Date.now();
  const result = await db().prepare(`INSERT INTO auth_rate_limits (key,hits,reset_at) VALUES (?,1,?)
    ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN reset_at<=? THEN 1 ELSE hits+1 END,
    reset_at=CASE WHEN reset_at<=? THEN excluded.reset_at ELSE reset_at END
    WHERE reset_at<=? OR hits<? RETURNING hits`).bind(hashSecret(key), now + period, now, now, now, limit).first();
  if (!result) throw new HttpError(429, '尝试次数较多，请稍后再试');
}

export async function limitAuth(req: Request, action: 'register' | 'login' | 'recover' | 'password' | 'profile', username = '') {
  // Cloudflare supplies this header. Ignore spoofable X-Forwarded-For values.
  const clientIp = req.headers.get('cf-connecting-ip');
  if (action === 'register' && !localHost(new URL(req.url).host)) console.info('Folio registration context', { trustedClientIp: !!clientIp });
  const ip = clientIp || (localHost(new URL(req.url).host) ? 'loopback' : 'unavailable');
  const period = action === 'register' ? 60 * 60 * 1000 : 15 * 60 * 1000;
  const ipLimit = action === 'register' ? 10 : action === 'recover' ? 12 : 40;
  await takeRateSlot(`ip:${action}:${ip}`, ipLimit, period);
  if (username) await takeRateSlot(`user:${action}:${username}`, action === 'recover' ? 6 : action === 'profile' ? 30 : 15, period);
}

export function authJson(data: unknown, req?: Request, token?: string, status = 200) {
  const h = new Headers({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
  if (req && token !== undefined) {
    const secure = !localHost(new URL(req.url).host);
    h.set('Set-Cookie', `${cookieName(req)}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? SESSION_SECONDS : 0}${secure ? '; Secure' : ''}`);
  }
  return Response.json(data, { status, headers: h });
}

export function authFailed(error: unknown) {
  const response = error instanceof z.ZodError
    ? Response.json({ error: error.issues[0]?.message || '请检查填写内容' }, { status: 400 })
    : failed(error);
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

async function issueSession(userId: string, passwordHash: string) {
  const token = randomBytes(32).toString('hex'), now = Date.now();
  const result = await db().prepare('INSERT INTO auth_sessions (token_hash,user_id,expires_at,created_at) SELECT ?,id,?,? FROM users WHERE id=? AND password_hash=?')
    .bind(hashSecret(token), now + SESSION_SECONDS * 1000, now, userId, passwordHash).run();
  if (!result.meta.changes) throw new HttpError(401, '登录状态已变化，请重新登录');
  await db().batch([
    db().prepare('DELETE FROM auth_sessions WHERE expires_at<=?').bind(now),
    db().prepare('DELETE FROM auth_rate_limits WHERE reset_at<?').bind(now - 86400000),
  ]);
  return token;
}

export async function register(req: Request) {
  const data = z.object({ username: usernameSchema, password: passwordSchema, name: z.string().trim().min(1, '请填写昵称').max(30) }).parse(await readAuthBody(req));
  await limitAuth(req, 'register', data.username);
  const id = crypto.randomUUID(), now = new Date().toISOString(), recovery = recoveryCode(), password = hashPassword(data.password);
  const result = await db().prepare('INSERT OR IGNORE INTO users (id,username,name,bio,avatar_color,password_hash,recovery_hash,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(id, data.username, data.name, '', AVATAR_COLORS[0], password, recoveryHash(recovery), now, now).run();
  if (!result.meta.changes) throw new HttpError(409, '这个用户名暂不可用，请换一个');
  const token = await issueSession(id, password);
  return authJson({ user: { id, username: data.username, name: data.name, bio: '', avatarColor: AVATAR_COLORS[0] }, recoveryCode: recovery }, req, token, 201);
}

export async function login(req: Request) {
  const data = z.object({ username: usernameSchema, password: z.string().min(1).max(128) }).parse(await readAuthBody(req));
  await limitAuth(req, 'login', data.username);
  const row = await db().prepare('SELECT * FROM users WHERE username=?').bind(data.username).first<UserRow>();
  if (!verifyPassword(data.password, row?.password_hash) || !row) throw new HttpError(401, '用户名或密码不正确');
  const token = await issueSession(row.id, row.password_hash);
  return authJson({ user: publicUser(row) }, req, token);
}

export async function logout(req: Request) {
  assertSameOrigin(req);
  const token = await sessionToken(req);
  if (token) await db().prepare('DELETE FROM auth_sessions WHERE token_hash=?').bind(hashSecret(token)).run();
  return authJson({ ok: true }, req, '');
}

async function replaceCredentials(row: UserRow, password: string, expectedColumn: 'password_hash' | 'recovery_hash', expected: string) {
  const recovery = recoveryCode(), nextRecovery = recoveryHash(recovery), nextPassword = hashPassword(password), token = randomBytes(32).toString('hex'), now = Date.now();
  // Every statement checks the freshly generated recovery hash. The batch is atomic,
  // so only the winning reset can revoke sessions and issue its replacement token.
  const result = await db().batch([
    db().prepare(`UPDATE users SET password_hash=?,recovery_hash=?,updated_at=? WHERE id=? AND ${expectedColumn}=?`)
      .bind(nextPassword, nextRecovery, new Date(now).toISOString(), row.id, expected),
    db().prepare('DELETE FROM auth_sessions WHERE user_id=? AND EXISTS (SELECT 1 FROM users WHERE id=? AND recovery_hash=?)').bind(row.id, row.id, nextRecovery),
    db().prepare('INSERT INTO auth_sessions (token_hash,user_id,expires_at,created_at) SELECT ?,id,?,? FROM users WHERE id=? AND recovery_hash=?')
      .bind(hashSecret(token), now + SESSION_SECONDS * 1000, now, row.id, nextRecovery),
  ]);
  if (!result[0].meta.changes) throw new HttpError(401, '账号状态已变化，请重新尝试');
  return { recovery, token };
}

export async function recover(req: Request) {
  const data = z.object({ username: usernameSchema, recoveryCode: recoverySchema, password: passwordSchema }).parse(await readAuthBody(req));
  await limitAuth(req, 'recover', data.username);
  const row = await db().prepare('SELECT * FROM users WHERE username=?').bind(data.username).first<UserRow>();
  const actual = Buffer.from(recoveryHash(data.recoveryCode), 'hex'), expected = Buffer.from(row?.recovery_hash || '0'.repeat(64), 'hex');
  if (!timingSafeEqual(actual, expected) || !row) throw new HttpError(401, '用户名或恢复码不正确');
  const { recovery, token } = await replaceCredentials(row, data.password, 'recovery_hash', row.recovery_hash);
  return authJson({ user: publicUser(row), recoveryCode: recovery }, req, token);
}

export async function changePassword(req: Request) {
  const data = z.object({ currentPassword: z.string().min(1).max(128), password: passwordSchema }).parse(await readAuthBody(req));
  const user = await getUser(req);
  if (!user) throw new HttpError(401, '请先登录');
  await limitAuth(req, 'password', user.username);
  const row = await db().prepare('SELECT * FROM users WHERE id=?').bind(user.id).first<UserRow>();
  if (!row || !verifyPassword(data.currentPassword, row.password_hash)) throw new HttpError(401, '当前密码不正确');
  const { recovery, token } = await replaceCredentials(row, data.password, 'password_hash', row.password_hash);
  return authJson({ recoveryCode: recovery }, req, token);
}

export async function updateProfile(req: Request) {
  const data = z.object({ name: z.string().trim().min(1, '请填写昵称').max(30), bio: z.string().trim().max(160), avatarColor: z.enum(AVATAR_COLORS) }).parse(await readAuthBody(req));
  const user = await getUser(req);
  if (!user) throw new HttpError(401, '请先登录');
  await limitAuth(req, 'profile', user.username);
  await db().prepare('UPDATE users SET name=?,bio=?,avatar_color=?,updated_at=? WHERE id=?').bind(data.name, data.bio, data.avatarColor, new Date().toISOString(), user.id).run();
  return authJson({ user: { id: user.id, username: user.username, ...data } });
}
