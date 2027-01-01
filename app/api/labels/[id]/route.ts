import {db,owner,failed} from '@/lib/server';
export async function DELETE(req:Request,ctx:{params:Promise<{id:string}>}){try{const u=await owner(req),{id}=await ctx.params;await db().prepare('DELETE FROM labels WHERE id = ? AND owner = ?').bind(id,u.userId).run();return Response.json({ok:true});}catch(e){return failed(e);}}
