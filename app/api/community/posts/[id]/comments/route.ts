import {communityJson,communityError,listComments,addComment} from '@/lib/community';
type Ctx={params:Promise<{id:string}>};
export async function GET(req:Request,ctx:Ctx) {try{return communityJson(await listComments(req,(await ctx.params).id));}catch(e){return communityError(e);}}
export async function POST(req:Request,ctx:Ctx) {try{return communityJson(await addComment(req,(await ctx.params).id),201);}catch(e){return communityError(e);}}
