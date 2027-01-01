import { z } from 'zod';
import {db,bucket,owner,failed,HttpError,photoRow} from '@/lib/server';
type Ctx={params:Promise<{id:string}>};
async function find(id:string,userId:string){const p=await db().prepare('SELECT * FROM photos WHERE id = ? AND owner = ?').bind(id,userId).first();if(!p)throw new HttpError(404,'照片不存在');return p;}
export async function GET(req:Request,ctx:Ctx){try{const u=await owner();const {id}=await ctx.params;const p=await find(id,u.userId);if(p.demo_file)return Response.redirect(new URL(`/demo/${p.demo_file}`,req.url));const key=new URL(req.url).searchParams.has('preview')?p.preview_key:p.original_key;const object=await bucket().get(String(key));if(!object)throw new HttpError(404,'照片文件不存在');return new Response(object.body,{headers:{'Content-Type':object.httpMetadata?.contentType||String(p.mime),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});}catch(e){return failed(e);}}
export async function PATCH(req:Request,ctx:Ctx){try{const u=await owner(req);const {id}=await ctx.params;const p=await find(id,u.userId);const data=z.object({title:z.string().trim().min(1).max(80).optional(),category:z.string().trim().min(1).max(30).optional(),favorite:z.boolean().optional()}).parse(await req.json());await db().prepare('UPDATE photos SET title = ?, category = ?, favorite = ? WHERE id = ? AND owner = ?').bind(data.title??p.title,data.category??p.category,data.favorite===undefined?p.favorite:Number(data.favorite),id,u.userId).run();return Response.json(photoRow(await find(id,u.userId)));}catch(e){return failed(e);}}
export async function DELETE(req:Request,ctx:Ctx){try{
  const u=await owner(req),{id}=await ctx.params,p=await find(id,u.userId);
  const published=await db().prepare('SELECT post_id FROM community_post_photos WHERE photo_id=? LIMIT 1').bind(id).first();
  if(published)throw new HttpError(409,'这张照片已用于社区作品，请先撤回相关社区作品');
  // Both conditions are rechecked inside the write transaction, including an
  // editor publishing or adding a photo between this read and the deletion.
  const unused=`NOT EXISTS(SELECT 1 FROM community_post_photos pp WHERE pp.photo_id=?)
    AND NOT EXISTS(SELECT 1 FROM books b,json_each(b.content,'$.spreads') s,json_each(s.value,'$.photoIds') ids WHERE b.owner=? AND ids.value=?)`;
  const results=await db().batch([
    db().prepare(`DELETE FROM labels WHERE photo_id=? AND owner=? AND ${unused}`).bind(id,u.userId,id,u.userId,id),
    db().prepare(`DELETE FROM photos WHERE id=? AND owner=? AND ${unused}`).bind(id,u.userId,id,u.userId,id),
  ]);
  if(!results[1].meta.changes)throw new HttpError(409,'这张照片正在摄影集或社区中使用，请先移除相关引用');
  if(p.original_key)await bucket().delete([String(p.original_key),String(p.preview_key)]);
  return Response.json({ok:true});
}catch(e){return failed(e);}}
