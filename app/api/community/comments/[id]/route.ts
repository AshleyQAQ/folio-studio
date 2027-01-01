import {communityJson,communityError,removeComment} from '@/lib/community';
type Ctx={params:Promise<{id:string}>};
export async function DELETE(req:Request,ctx:Ctx) {try{return communityJson(await removeComment(req,(await ctx.params).id));}catch(e){return communityError(e);}}
