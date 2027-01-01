import {communityJson,communityError,getPost,withdrawPost} from '@/lib/community';
type Ctx={params:Promise<{id:string}>};
export async function GET(req:Request,ctx:Ctx) {try{return communityJson(await getPost(req,(await ctx.params).id));}catch(e){return communityError(e);}}
export async function DELETE(req:Request,ctx:Ctx) {try{return communityJson(await withdrawPost(req,(await ctx.params).id));}catch(e){return communityError(e);}}
