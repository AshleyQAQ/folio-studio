import { env } from 'cloudflare:workers';
import { getUser, assertSameOrigin } from '@/lib/auth';
import { z } from 'zod';

export class HttpError extends Error {constructor(public status:number,message:string){super(message);}}
export async function owner(request?:Request){
  if(request && !['GET','HEAD'].includes(request.method)){
    assertSameOrigin(request);
  }
  const user=await getUser(request);if(!user)throw new HttpError(401,'请先登录，保存你的作品');return user;
}
export function db(){if(!env.DB)throw new HttpError(503,'作品库暂时不可用，请稍后重试');return env.DB;}
export function bucket(){if(!env.BUCKET)throw new HttpError(503,'照片存储暂时不可用');return env.BUCKET;}
export function failed(error:unknown){
  if(error instanceof HttpError)return Response.json({error:error.message},{status:error.status});
  if(error instanceof z.ZodError)return Response.json({error:'内容格式不正确，请检查后重试'},{status:400});
  console.error(error instanceof Error?error.message:'Request failed');
  return Response.json({error:'操作没有完成，请稍后重试'},{status:500});
}
export function photoRow(p:Record<string,unknown>){return {id:p.id,title:p.title,category:p.category,favorite:!!p.favorite,width:p.width,height:p.height,createdAt:p.created_at,demo:!!p.demo_file,src:p.demo_file?`/demo/${p.demo_file}`:`/api/photos/${p.id}?preview=1`,original:p.demo_file?`/demo/${p.demo_file}`:`/api/photos/${p.id}`};}
export function bookRow(b:Record<string,unknown>){return {...JSON.parse(String(b.content)),id:b.id,title:b.title,createdAt:b.created_at,updatedAt:b.updated_at,shareToken:b.share_token};}
const spreadSchema=z.object({id:z.string().min(1).max(80),layout:z.enum(['cover','single','duo','editorial','grid','full']),photoIds:z.array(z.string().min(1).max(100)).min(1).max(4),caption:z.string().max(180),chapter:z.string().max(60),fit:z.enum(['contain','cover']),focusX:z.number().min(0).max(100),focusY:z.number().min(0).max(100)});
export const bookSchema=z.object({title:z.string().trim().min(1).max(80),subtitle:z.string().max(120),author:z.string().max(60),theme:z.enum(['ivory','noir','journal']),spreads:z.array(spreadSchema).min(1).max(80)});
export const labelSchema=z.object({photoId:z.string().min(1).max(100),config:z.object({title:z.string().trim().min(1).max(50),subtitle:z.string().max(100),style:z.enum(['ivory','white','noir']),detail:z.number().int().min(20).max(80),showPhoto:z.boolean()})});
export async function validatePhotos(ids:string[],userId:string){
  const unique=[...new Set(ids)];const rows=await db().prepare('SELECT id FROM photos WHERE owner = ?').bind(userId).all<{id:string}>();const owned=new Set(rows.results.map(p=>p.id));
  if(unique.some(id=>!owned.has(id)))throw new HttpError(400,'有照片已被移除，请重新选片');
}
