import { logout, authFailed } from '@/lib/auth';
export async function POST(req: Request) { try { return await logout(req); } catch (error) { return authFailed(error); } }
