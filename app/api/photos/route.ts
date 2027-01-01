import {db,bucket,owner,failed,HttpError,photoRow} from '@/lib/server';
function sniff(b:Uint8Array){if(b[0]===255&&b[1]===216&&b[2]===255)return 'image/jpeg';if(b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71)return 'image/png';if(String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP')return 'image/webp';return '';}
export async function POST(request:Request){try{
  const user=await owner(request);if(Number(request.headers.get('content-length')||0)>25*1024*1024)throw new HttpError(413,'单张照片请控制在 20 MB 以内');
  const form=await request.formData();const file=form.get('file'),preview=form.get('preview');
  if(!(file instanceof File)||!(preview instanceof File)||!file.size||file.size>20*1024*1024||preview.size>4*1024*1024)throw new HttpError(400,'请选择 20 MB 以内的 JPG、PNG 或 WebP 照片');
  const originalData=await file.arrayBuffer(),previewData=await preview.arrayBuffer();const mime=sniff(new Uint8Array(originalData)),pmime=sniff(new Uint8Array(previewData));
  if(!mime||!pmime)throw new HttpError(415,'暂时支持 JPG、PNG、WebP；HEIC 请先转换');
  const width=Number(form.get('width')),height=Number(form.get('height'));if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>150000000)throw new HttpError(400,'照片尺寸无法识别或过大');
  const count=await db().prepare('SELECT COUNT(*) AS n FROM photos WHERE owner = ?').bind(user.userId).first<{n:number}>();if((count?.n||0)>=500)throw new HttpError(400,'当前作品库上限为 500 张，请先整理作品');
  const id=crypto.randomUUID(),base=`photos/${user.userId}/${id}`,now=new Date().toISOString();
  const title=String(form.get('title')||file.name.replace(/\.[^.]+$/,'')).slice(0,80)||'未命名作品';
  const row={id,owner:user.userId,title,category:'未分类',favorite:0,width,height,original_key:base+'/original',preview_key:base+'/preview',mime,created_at:now};
  try{await Promise.all([bucket().put(row.original_key,originalData,{httpMetadata:{contentType:mime}}),bucket().put(row.preview_key,previewData,{httpMetadata:{contentType:pmime}})]);await db().prepare('INSERT INTO photos (id,owner,title,category,favorite,width,height,original_key,preview_key,mime,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)').bind(id,user.userId,title,'未分类',0,width,height,row.original_key,row.preview_key,mime,now).run();}
  catch(e){await bucket().delete([row.original_key,row.preview_key]);throw e;}
  return Response.json(photoRow(row),{status:201});
}catch(e){return failed(e);}}
