import {communityJson,communityError,recordDownload} from '@/lib/community';
type Ctx={params:Promise<{id:string}>};
export async function POST(req:Request,ctx:Ctx) {try{return communityJson(await recordDownload(req,(await ctx.params).id));}catch(e){return communityError(e);}}
