import {db,owner,failed,HttpError,bookSchema,validatePhotos,bookRow} from '@/lib/server';
type Ctx={params:Promise<{id:string}>};
export async function PATCH(req:Request,ctx:Ctx){try{const u=await owner(req),{id}=await ctx.params;const old=await db().prepare('SELECT * FROM books WHERE id = ? AND owner = ?').bind(id,u.userId).first();if(!old)throw new HttpError(404,'摄影集不存在');const data=bookSchema.parse(await req.json());await validatePhotos(data.spreads.flatMap(s=>s.photoIds),u.userId);const now=new Date().toISOString();await db().prepare('UPDATE books SET title = ?, content = ?, updated_at = ? WHERE id = ? AND owner = ?').bind(data.title,JSON.stringify(data),now,id,u.userId).run();return Response.json(bookRow({...old,title:data.title,content:JSON.stringify(data),updated_at:now}));}catch(e){return failed(e);}}
export async function DELETE(req:Request,ctx:Ctx){try{
  const u=await owner(req),{id}=await ctx.params;
  const existing=await db().prepare('SELECT id FROM books WHERE id=? AND owner=?').bind(id,u.userId).first();
  if(!existing)throw new HttpError(404,'摄影集不存在');
  const removed=await db().prepare('DELETE FROM books WHERE id=? AND owner=? AND NOT EXISTS(SELECT 1 FROM community_posts p WHERE p.book_id=books.id)').bind(id,u.userId).run();
  if(!removed.meta.changes)throw new HttpError(409,'这本摄影集已经发布到社区，请先撤回社区作品再删除');
  return Response.json({ok:true});
}catch(e){return failed(e);}}
