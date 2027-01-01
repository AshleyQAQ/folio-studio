import { updateProfile, authFailed } from '@/lib/auth';
export async function PATCH(req: Request) { try { return await updateProfile(req); } catch (error) { return authFailed(error); } }
