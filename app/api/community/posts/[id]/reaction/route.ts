import {communityJson,communityError,reactToPost} from '@/lib/community';
type Ctx={params:Promise<{id:string}>};
export async function PUT(req:Request,ctx:Ctx) {try{return communityJson(await reactToPost(req,(await ctx.params).id));}catch(e){return communityError(e);}}
