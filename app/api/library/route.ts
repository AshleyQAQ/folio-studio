import { getUser,publicUser } from '@/lib/auth';
import {db,photoRow,bookRow,failed} from '@/lib/server';
export async function GET(req:Request){try{
  const user=await getUser(req);if(!user)return Response.json({user:null,photos:[],books:[],labels:[]},{headers:{'Cache-Control':'no-store'}});
  const [p,b,l]=await Promise.all([db().prepare('SELECT * FROM photos WHERE owner = ? ORDER BY created_at DESC').bind(user.userId).all(),db().prepare('SELECT * FROM books WHERE owner = ? ORDER BY updated_at DESC').bind(user.userId).all(),db().prepare('SELECT * FROM labels WHERE owner = ? ORDER BY created_at DESC').bind(user.userId).all()]);
  return Response.json({user:publicUser(user),photos:p.results.map(photoRow),books:b.results.map(bookRow),labels:l.results.map(r=>({id:r.id,photoId:r.photo_id,title:r.title,config:JSON.parse(String(r.config)),createdAt:r.created_at}))},{headers:{'Cache-Control':'no-store'}});
}catch(e){return failed(e);}}
