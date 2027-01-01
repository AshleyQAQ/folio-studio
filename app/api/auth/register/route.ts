import { register, authFailed } from '@/lib/auth';
export async function POST(req: Request) { try { return await register(req); } catch (error) { return authFailed(error); } }
