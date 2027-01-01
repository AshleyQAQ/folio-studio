import { login, authFailed } from '@/lib/auth';
export async function POST(req: Request) { try { return await login(req); } catch (error) { return authFailed(error); } }
