import { getUser, publicUser, authJson, authFailed } from '@/lib/auth';
export async function GET(req: Request) {
  try { const user = await getUser(req); return authJson({ user: user ? publicUser(user) : null }); }
  catch (error) { return authFailed(error); }
}
