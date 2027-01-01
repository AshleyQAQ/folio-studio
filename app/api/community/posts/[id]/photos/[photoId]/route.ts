import {communityError,publicPhoto} from '@/lib/community';
type Ctx={params:Promise<{id:string;photoId:string}>};
export async function GET(req:Request,ctx:Ctx) {try{const {id,photoId}=await ctx.params;return await publicPhoto(req,id,photoId);}catch(e){return communityError(e);}}
