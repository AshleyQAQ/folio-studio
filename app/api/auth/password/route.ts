import { changePassword, authFailed } from '@/lib/auth';
export async function POST(req: Request) { try { return await changePassword(req); } catch (error) { return authFailed(error); } }
