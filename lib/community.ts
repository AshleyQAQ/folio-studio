import {z} from 'zod';
import {getUser} from '@/lib/auth';
import {bookSchema, bucket, db, failed, HttpError, owner} from '@/lib/server';
import type {Book, Photo} from '@/lib/types';
import type {CommunityAuthor, CommunityComment, CommunityDetail, CommunityPost, CommunityReaction} from '@/lib/community-types';

type Row = Record<string, unknown>;
type PublicPhoto = Pick<Photo, 'id'|'title'|'category'|'width'|'height'|'createdAt'>;
type Snapshot = {book: Book; photos: PublicPhoto[]};
const idSchema = z.string().uuid();
const postInput = z.object({
  bookId: idSchema,
  caption: z.string().trim().max(1000),
  category: z.string().trim().min(1).max(30),
  allowDownload: z.boolean().default(false),
  rightsConfirmed: z.literal(true),
}).strict();

export const communityHeaders = {'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
export function communityJson(data: unknown, status=200) {return Response.json(data,{status,headers:communityHeaders});}
export function communityError(error: unknown) {
  const response=failed(error);
  response.headers.set('Cache-Control','private, no-store');
  response.headers.set('X-Content-Type-Options','nosniff');
  return response;
}
export function communityId(value:string) {return idSchema.parse(value);}
export function sameOrigin(req:Request) {
  const origin=req.headers.get('origin');
  const fetchSite=req.headers.get('sec-fetch-site');
  if(fetchSite==='cross-site'||(origin!==new URL(req.url).origin && !(origin===null&&fetchSite==='same-origin')))
    throw new HttpError(403,'请求来源不匹配，请在折页网站内操作');
}
async function actor(req:Request) {const user=await owner(req);sameOrigin(req);return user;}
export async function communityBody(req:Request, maxBytes=8192):Promise<unknown> {
  if(!req.headers.get('content-type')?.toLowerCase().includes('application/json'))throw new HttpError(415,'请使用 JSON 提交内容');
  const length=Number(req.headers.get('content-length')||0);
  if(length>maxBytes)throw new HttpError(413,'内容太长，请精简后再试');
  const reader=req.body?.getReader();if(!reader)throw new HttpError(400,'缺少提交内容');
  let bytes=0,text='';const decoder=new TextDecoder();
  try {while(true){const chunk=await reader.read();if(chunk.done)break;bytes+=chunk.value.byteLength;if(bytes>maxBytes){await reader.cancel();throw new HttpError(413,'内容太长，请精简后再试');}text+=decoder.decode(chunk.value,{stream:true});}text+=decoder.decode();}
  finally {reader.releaseLock();}
  try{return JSON.parse(text);}catch{throw new HttpError(400,'内容格式不正确');}
}

async function digest(value:string) {const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');}
async function ipKey(req:Request) {return digest(req.headers.get('cf-connecting-ip')||'unknown-browser');}
async function limit(key:string,max:number,seconds:number) {
  const now=Math.floor(Date.now()/1000),expiry=now+seconds;
  const row=await db().prepare(`INSERT INTO community_rate_limits (key,hits,expires_at) VALUES (?,1,?)
    ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN expires_at<=? THEN 1 ELSE hits+1 END,
      expires_at=CASE WHEN expires_at<=? THEN ? ELSE expires_at END
    WHERE expires_at<=? OR hits<? RETURNING hits`).bind(key,expiry,now,now,expiry,now,max).first();
  if(!row)throw new HttpError(429,'操作有些频繁，请稍后再试');
  // Bounded retention; rate-limit records contain hashed keys rather than raw IPs.
  if(Math.random()<.02)await db().prepare('DELETE FROM community_rate_limits WHERE expires_at < ?').bind(now-86400).run();
}

const selectPost=`SELECT p.*,u.username AS author_username,u.name AS author_name,u.bio AS author_bio,u.avatar_color AS author_color,
  (SELECT count(*) FROM community_reactions r WHERE r.post_id=p.id AND r.kind='like') AS like_count,
  (SELECT count(*) FROM community_reactions r WHERE r.post_id=p.id AND r.kind='save') AS save_count,
  (SELECT count(*) FROM community_comments c WHERE c.post_id=p.id) AS comment_count,
  (SELECT count(*) FROM community_downloads d WHERE d.post_id=p.id) AS download_count,
  EXISTS(SELECT 1 FROM community_reactions r WHERE r.post_id=p.id AND r.kind='like' AND r.user_id=?) AS liked,
  EXISTS(SELECT 1 FROM community_reactions r WHERE r.post_id=p.id AND r.kind='save' AND r.user_id=?) AS saved,
  CASE WHEN p.owner=? THEN (SELECT count(*) FROM community_reports x WHERE x.post_id=p.id) ELSE NULL END AS report_count
  FROM community_posts p JOIN users u ON u.id=p.owner`;

function authorFrom(row:Row):CommunityAuthor {
  return {id:String(row.owner),username:String(row.author_username),name:String(row.author_name),bio:String(row.author_bio||''),avatarColor:String(row.author_color||'#a65139')};
}
function parseSnapshot(row:Row):Snapshot {return JSON.parse(String(row.snapshot)) as Snapshot;}
function postFrom(row:Row,userId?:string):CommunityPost {
  const snapshot=parseSnapshot(row),cover=snapshot.photos[0];
  return {id:String(row.id),bookId:String(row.book_id),title:String(row.title),caption:String(row.caption),category:String(row.category),
    allowDownload:!!row.allow_download,createdAt:String(row.created_at),author:authorFrom(row),
    cover:{src:`/api/community/posts/${row.id}/photos/${cover.id}`,width:cover.width,height:cover.height,title:cover.title},
    photoCount:snapshot.photos.length,likeCount:Number(row.like_count),saveCount:Number(row.save_count),commentCount:Number(row.comment_count),downloadCount:Number(row.download_count),
    liked:!!row.liked,saved:!!row.saved,isOwner:row.owner===userId,...(row.owner===userId?{reportCount:Number(row.report_count||0)}:{})};
}
async function postRow(id:string,userId?:string) {
  const row=await db().prepare(`${selectPost} WHERE p.id=?`).bind(userId||'',userId||'',userId||'',id).first<Row>();
  if(!row)throw new HttpError(404,'作品集已撤回或不存在');return row;
}
function offsetFrom(value:string|null) {if(value===null)return 0;return z.coerce.number().int().min(0).max(100000).parse(value);}

export async function listPosts(req:Request) {
  const user=await getUser(req),url=new URL(req.url),sort=z.enum(['latest','popular']).parse(url.searchParams.get('sort')||'latest');
  const filter=z.enum(['all','saved','mine']).parse(url.searchParams.get('filter')||'all');
  const q=z.string().max(80).parse(url.searchParams.get('q')||'').trim();
  const category=z.string().max(30).parse(url.searchParams.get('category')||'');
  const username=z.string().max(24).parse(url.searchParams.get('author')||'').toLowerCase();
  if(filter!=='all'&&!user)throw new HttpError(401,'登录后查看自己的作品和收藏');
  const offset=offsetFrom(url.searchParams.get('cursor')),where:string[]=[],params:unknown[]=[user?.userId||'',user?.userId||'',user?.userId||''];
  if(category&&category!=='全部'){where.push('p.category=?');params.push(category);}
  if(q){where.push('(instr(lower(p.title),lower(?))>0 OR instr(lower(p.caption),lower(?))>0 OR instr(lower(u.name),lower(?))>0)');params.push(q,q,q);}
  if(username){where.push('u.username=?');params.push(username);}
  if(filter==='mine'){where.push('p.owner=?');params.push(user!.userId);}
  if(filter==='saved'){where.push("EXISTS(SELECT 1 FROM community_reactions r WHERE r.post_id=p.id AND r.user_id=? AND r.kind='save')");params.push(user!.userId);}
  const order=sort==='popular'?'like_count DESC,p.created_at DESC,p.id DESC':'p.created_at DESC,p.id DESC';
  const rows=await db().prepare(`${selectPost}${where.length?' WHERE '+where.join(' AND '):''} ORDER BY ${order} LIMIT 21 OFFSET ?`).bind(...params,offset).all<Row>();
  return {posts:rows.results.slice(0,20).map(r=>postFrom(r,user?.userId)),nextCursor:rows.results.length>20?String(offset+20):null};
}

export async function publishPost(req:Request) {
  const user=await actor(req),input=postInput.parse(await communityBody(req));
  const existing=await db().prepare('SELECT id FROM community_posts WHERE book_id=? AND owner=?').bind(input.bookId,user.userId).first<{id:string}>();
  if(existing)return {post:postFrom(await postRow(existing.id,user.userId),user.userId)};
  const row=await db().prepare('SELECT * FROM books WHERE id=? AND owner=?').bind(input.bookId,user.userId).first<Row>();
  if(!row)throw new HttpError(404,'只能发布自己保存的摄影集');
  const content=bookSchema.parse(JSON.parse(String(row.content)));
  const ids=[...new Set(content.spreads.flatMap(s=>s.photoIds))];
  if(!ids.length||ids.length>320)throw new HttpError(400,'摄影集需要包含自己的摄影作品');
  const idsJson=JSON.stringify(ids);
  const photoRows=await db().prepare('SELECT * FROM photos WHERE owner=? AND id IN (SELECT value FROM json_each(?))').bind(user.userId,idsJson).all<Row>();
  if(photoRows.results.length!==ids.length)throw new HttpError(409,'有作品已被移除，请重新整理摄影集后发布');
  if(photoRows.results.some(p=>p.demo_file))throw new HttpError(400,'示例照片只用于欣赏和练习，请使用自己上传的摄影作品发布社区');
  await limit(`publish:${user.userId}`,10,86400);
  const count=await db().prepare('SELECT count(*) AS n FROM community_posts WHERE owner=?').bind(user.userId).first<{n:number}>();
  if((count?.n||0)>=50)throw new HttpError(409,'已发布 50 本摄影集，可先撤回旧作品再发布');
  const now=new Date().toISOString(),id=crypto.randomUUID();
  const ordered=ids.map(photoId=>photoRows.results.find(p=>p.id===photoId)!);
  const book:Book={...content,id:input.bookId,createdAt:String(row.created_at),updatedAt:String(row.updated_at)};
  const snapshot:Snapshot={book,photos:ordered.map(p=>({id:String(p.id),title:String(p.title),category:String(p.category),width:Number(p.width),height:Number(p.height),createdAt:String(p.created_at)}))};
  // The transaction rechecks the source book and every owned photo, so a concurrent
  // delete/edit cannot publish a partial or stale authorization decision.
  const insert=db().prepare(`INSERT INTO community_posts (id,owner,book_id,title,caption,category,allow_download,snapshot,created_at)
    SELECT ?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM books WHERE id=? AND owner=? AND content=?)
    AND (SELECT count(*) FROM photos WHERE owner=? AND demo_file IS NULL AND id IN (SELECT value FROM json_each(?)))=?
    AND (SELECT count(*) FROM community_posts WHERE owner=?)<50
    ON CONFLICT(book_id) DO NOTHING`).bind(id,user.userId,input.bookId,book.title,input.caption,input.category,Number(input.allowDownload),JSON.stringify(snapshot),now,input.bookId,user.userId,String(row.content),user.userId,idsJson,ids.length,user.userId);
  const statements=[insert,db().prepare('INSERT INTO community_post_photos (post_id,photo_id) SELECT ?,id FROM photos WHERE owner=? AND id IN (SELECT value FROM json_each(?)) AND EXISTS(SELECT 1 FROM community_posts WHERE id=?)').bind(id,user.userId,idsJson,id)];
  const results=await db().batch(statements);
  if(!results[0].meta.changes){const raced=await db().prepare('SELECT id FROM community_posts WHERE book_id=? AND owner=?').bind(input.bookId,user.userId).first<{id:string}>();if(raced)return {post:postFrom(await postRow(raced.id,user.userId),user.userId)};throw new HttpError(409,'作品集刚刚发生变化，请刷新后重新发布');}
  return {post:postFrom(await postRow(id,user.userId),user.userId)};
}

export async function getPost(req:Request,id:string):Promise<CommunityDetail> {
  communityId(id);const user=await getUser(req),row=await postRow(id,user?.userId),snapshot=parseSnapshot(row);
  const photos:Photo[]=snapshot.photos.map(p=>({...p,favorite:false,src:`/api/community/posts/${id}/photos/${p.id}`,original:row.allow_download?`/api/community/posts/${id}/photos/${p.id}?download=1`:''}));
  return {post:postFrom(row,user?.userId),book:snapshot.book,photos};
}

export async function withdrawPost(req:Request,id:string) {
  communityId(id);const user=await actor(req),row=await postRow(id,user.userId);
  if(row.owner!==user.userId)throw new HttpError(403,'只有作者可以撤回作品集');
  const tables=['community_post_photos','community_reactions','community_comments','community_reports','community_downloads'];
  await db().batch([...tables.map(table=>db().prepare(`DELETE FROM ${table} WHERE post_id=? AND EXISTS(SELECT 1 FROM community_posts WHERE id=? AND owner=?)`).bind(id,id,user.userId)),db().prepare('DELETE FROM community_posts WHERE id=? AND owner=?').bind(id,user.userId)]);
  return {ok:true};
}

export async function publicPhoto(req:Request,id:string,photoId:string) {
  communityId(id);communityId(photoId);
  const row=await db().prepare(`SELECT ph.*,p.allow_download FROM community_posts p JOIN community_post_photos pp ON pp.post_id=p.id
    JOIN photos ph ON ph.id=pp.photo_id AND ph.owner=p.owner WHERE p.id=? AND ph.id=?`).bind(id,photoId).first<Row>();
  if(!row)throw new HttpError(404,'照片已撤回或不存在');
  const downloading=new URL(req.url).searchParams.get('download')==='1';
  if(downloading&&!row.allow_download)throw new HttpError(403,'作者没有开放下载');
  const key=downloading?row.original_key:row.preview_key;if(!key)throw new HttpError(404,'照片文件不存在');
  const object=await bucket().get(String(key));if(!object)throw new HttpError(404,'照片文件不存在');
  const headers:Record<string,string>={...communityHeaders,'Content-Type':object.httpMetadata?.contentType||String(row.mime),'Content-Security-Policy':"default-src 'none'; sandbox"};
  if(downloading){const ext=String(row.mime)==='image/png'?'png':String(row.mime)==='image/webp'?'webp':'jpg';const title=String(row.title).replace(/[\x00-\x1f\x7f/\\]/g,'').slice(0,80)||'photograph';headers['Content-Disposition']=`attachment; filename="folio-photo.${ext}"; filename*=UTF-8''${encodeURIComponent(`${title}.${ext}`).replace(/'/g,'%27')}`;}
  return new Response(object.body,{headers});
}

export async function reactToPost(req:Request,id:string):Promise<CommunityReaction> {
  communityId(id);const user=await actor(req),input=z.object({kind:z.enum(['like','save']),active:z.boolean()}).strict().parse(await communityBody(req));
  await postRow(id,user.userId);await limit(`reaction:${user.userId}`,120,60);
  if(input.active){await db().prepare('INSERT INTO community_reactions (post_id,user_id,kind,created_at) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM community_posts WHERE id=?) ON CONFLICT(post_id,user_id,kind) DO NOTHING').bind(id,user.userId,input.kind,new Date().toISOString(),id).run();}
  else await db().prepare('DELETE FROM community_reactions WHERE post_id=? AND user_id=? AND kind=?').bind(id,user.userId,input.kind).run();
  const post=postFrom(await postRow(id,user.userId),user.userId);return {likeCount:post.likeCount,saveCount:post.saveCount,liked:post.liked,saved:post.saved};
}

function commentFrom(row:Row,userId?:string):CommunityComment {
  return {id:String(row.id),body:String(row.body),createdAt:String(row.created_at),author:{id:String(row.user_id),username:String(row.username),name:String(row.name),avatarColor:String(row.avatar_color)},canDelete:row.user_id===userId||row.post_owner===userId};
}
const selectComment='SELECT c.*,u.username,u.name,u.avatar_color,p.owner AS post_owner FROM community_comments c JOIN users u ON u.id=c.user_id JOIN community_posts p ON p.id=c.post_id';
export async function listComments(req:Request,id:string) {
  communityId(id);const user=await getUser(req);await postRow(id,user?.userId);
  const offset=offsetFrom(new URL(req.url).searchParams.get('cursor'));
  const rows=await db().prepare(`${selectComment} WHERE c.post_id=? ORDER BY c.created_at DESC,c.id DESC LIMIT 31 OFFSET ?`).bind(id,offset).all<Row>();
  return {comments:rows.results.slice(0,30).map(r=>commentFrom(r,user?.userId)),nextCursor:rows.results.length>30?String(offset+30):null};
}
export async function addComment(req:Request,id:string) {
  communityId(id);const user=await actor(req),input=z.object({body:z.string().trim().min(1).max(500)}).strict().parse(await communityBody(req));
  if(!input.body.replace(/[\s\u200b-\u200d\ufeff]/g,''))throw new HttpError(400,'请写下评论内容');
  await postRow(id,user.userId);await limit(`comment-minute:${user.userId}`,10,60);await limit(`comment-day:${user.userId}`,150,86400);
  const commentId=crypto.randomUUID(),now=new Date().toISOString();
  const result=await db().prepare('INSERT INTO community_comments (id,post_id,user_id,body,created_at) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM community_posts WHERE id=?) AND (SELECT count(*) FROM community_comments WHERE post_id=?)<3000').bind(commentId,id,user.userId,input.body,now,id,id).run();
  if(!result.meta.changes)throw new HttpError(409,'作品已撤回，或评论已达到上限');
  const row=await db().prepare(`${selectComment} WHERE c.id=?`).bind(commentId).first<Row>();if(!row)throw new HttpError(404,'作品已撤回');
  return {comment:commentFrom(row,user.userId)};
}
export async function removeComment(req:Request,id:string) {
  communityId(id);const user=await actor(req),row=await db().prepare(`${selectComment} WHERE c.id=?`).bind(id).first<Row>();
  if(!row)throw new HttpError(404,'评论已不存在');
  if(row.user_id!==user.userId&&row.post_owner!==user.userId)throw new HttpError(403,'只能删除自己的评论或自己作品下的评论');
  await db().prepare('DELETE FROM community_comments WHERE id=? AND (user_id=? OR EXISTS(SELECT 1 FROM community_posts p WHERE p.id=community_comments.post_id AND p.owner=?))').bind(id,user.userId,user.userId).run();
  return {ok:true};
}

export async function reportPost(req:Request,id:string) {
  communityId(id);const user=await actor(req),input=z.object({reason:z.string().trim().min(2).max(500)}).strict().parse(await communityBody(req));
  const row=await postRow(id,user.userId);if(row.owner===user.userId)throw new HttpError(400,'自己的作品可直接撤回');
  await limit(`report:${user.userId}`,10,86400);
  await db().prepare('INSERT INTO community_reports (post_id,user_id,reason,created_at) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM community_posts WHERE id=?) ON CONFLICT(post_id,user_id) DO UPDATE SET reason=excluded.reason,created_at=excluded.created_at').bind(id,user.userId,input.reason,new Date().toISOString(),id).run();
  return {ok:true};
}

export async function recordDownload(req:Request,id:string) {
  communityId(id);sameOrigin(req);const input=z.object({requestId:idSchema}).strict().parse(await communityBody(req)),row=await postRow(id);
  if(!row.allow_download)throw new HttpError(403,'作者没有开放下载');
  const user=await getUser(req);await limit(`download:${user?.userId||await ipKey(req)}`,120,3600);
  await db().prepare('INSERT INTO community_downloads (post_id,request_id,created_at) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM community_posts WHERE id=? AND allow_download=1) ON CONFLICT(post_id,request_id) DO NOTHING').bind(id,input.requestId,new Date().toISOString(),id).run();
  const fresh=await postRow(id,user?.userId);return {ok:true,downloadCount:Number(fresh.download_count)};
}

export async function profile(username:string) {
  const name=z.string().regex(/^[a-z0-9_]{3,24}$/).parse(username.toLowerCase());
  const row=await db().prepare(`SELECT u.id,u.username,u.name,u.bio,u.avatar_color,
    (SELECT count(*) FROM community_posts p WHERE p.owner=u.id) AS post_count,
    (SELECT count(*) FROM community_reactions r JOIN community_posts p ON p.id=r.post_id WHERE p.owner=u.id AND r.kind='like') AS like_count
    FROM users u WHERE u.username=?`).bind(name).first<Row>();
  if(!row)throw new HttpError(404,'这位摄影者还没有加入折页');
  return {user:{id:String(row.id),username:String(row.username),name:String(row.name),bio:String(row.bio||''),avatarColor:String(row.avatar_color)},postCount:Number(row.post_count),likeCount:Number(row.like_count)};
}
