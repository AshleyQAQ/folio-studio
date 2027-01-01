import {db,bookRow,photoRow} from '@/lib/server';
import Reader from './reader';
import {Book,Photo} from '@/lib/types';
import type { Metadata } from 'next';
export const dynamic='force-dynamic';
// Link sharing does not enroll a personal collection in search-engine indexes.
export const metadata:Metadata={title:'摄影集阅读 · 折页 Folio',robots:{index:false,follow:false}};
export default async function SharedPage({params}:{params:Promise<{token:string}>}){
 const {token}=await params;const row=await db().prepare('SELECT * FROM books WHERE share_token = ?').bind(token).first();
 if(!row)return <div className="share-invalid"><h1>这本书，暂时合上了。</h1><p>分享链接已撤回或不存在。请联系摄影集作者获取新的链接。</p><a className="primary" href="/">回到折页</a></div>;
 const book=bookRow(row) as Book,ids=new Set(book.spreads.flatMap(s=>s.photoIds));const all=await db().prepare('SELECT * FROM photos WHERE owner = ?').bind(row.owner).all();const photos=all.results.filter(p=>ids.has(String(p.id))).map(p=>({...photoRow(p),src:`/api/shared/${token}/${p.id}`,original:''})) as Photo[];
 return <Reader book={book} photos={photos}/>;
}
