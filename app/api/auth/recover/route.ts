import { recover, authFailed } from '@/lib/auth';
export async function POST(req: Request) { try { return await recover(req); } catch (error) { return authFailed(error); } }
