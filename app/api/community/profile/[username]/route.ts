import {communityJson,communityError,profile} from '@/lib/community';
type Ctx={params:Promise<{username:string}>};
export async function GET(_req:Request,ctx:Ctx) {try{return communityJson(await profile((await ctx.params).username));}catch(e){return communityError(e);}}
