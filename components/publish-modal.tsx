'use client';
import {useState} from 'react';
import {Globe2,Loader2,BookOpen} from 'lucide-react';
import {Book} from '@/lib/types';
import {CommunityPost} from '@/lib/community-types';
import {api} from '@/lib/client';
import {Modal} from './common';

export default function PublishModal({books,initialBookId,onClose,onPublished,onCreate}:{books:Book[];initialBookId?:string;onClose:()=>void;onPublished:(post:CommunityPost)=>void;onCreate:()=>void}){
 const [bookId,setBookId]=useState(initialBookId||books[0]?.id||'');
 const [caption,setCaption]=useState(''),[category,setCategory]=useState('旅行'),[allowDownload,setAllowDownload]=useState(false),[rights,setRights]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(e:React.FormEvent){
  e.preventDefault();if(busy||!rights)return;setBusy(true);setError('');
  try{const result=await api<{post:CommunityPost}>('/api/community/posts','POST',{bookId,caption,category,allowDownload,rightsConfirmed:rights});onPublished(result.post);}
  catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <Modal title="把这本书，分享给同频的人" onClose={()=>{if(!busy)onClose();}}>
  {!books.length?<div className="community-empty compact"><BookOpen size={34}/><h3>先完成你的第一本摄影集</h3><p>从作品库上传自己的摄影作品，编排成书后，就可以发布到社区。</p><button className="primary" onClick={onCreate}>去创作摄影集</button></div>:<form onSubmit={submit}>
   <p className="modal-copy">发布后，所有访客都能欣赏这本摄影集、留下喜欢与评论。你的其他照片保持私密。</p>
   <label>选择摄影集<select aria-label="发布的摄影集" value={bookId} onChange={e=>setBookId(e.target.value)}>{books.map(b=><option key={b.id} value={b.id}>{b.title}</option>)}</select></label>
   <label>写下这组作品的故事<textarea aria-label="作品故事" value={caption} onChange={e=>setCaption(e.target.value)} maxLength={500} rows={4} placeholder="在哪里，遇见了怎样的光？"/><span className="community-field-hint">{caption.length} / 500</span></label>
   <label>作品主题<select aria-label="作品主题" value={category} onChange={e=>setCategory(e.target.value)}>{['旅行','风景','建筑','街头','人像','日常','黑白','其他'].map(c=><option key={c}>{c}</option>)}</select></label>
   <label className="community-check"><input type="checkbox" checked={allowDownload} onChange={e=>setAllowDownload(e.target.checked)}/><span>允许访客下载原照片和阅读版摄影集 PDF<small>不勾选时，社区只提供在线欣赏。</small></span></label>
   <label className="community-check"><input type="checkbox" required checked={rights} onChange={e=>setRights(e.target.checked)}/><span>我拥有这些作品的发布权，同意在社区公开展示。<small>示例图库供欣赏与练习，请用自己的摄影作品发布。</small></span></label>
   <p className="fine-print">社区保存本次排版。后续修改工作室里的摄影集不会自动更新社区版本；可撤回后重新发布。</p>
   {error&&<p className="community-error" role="alert">{error}</p>}
   <button className="primary full" disabled={busy||!rights||!bookId}>{busy?<Loader2 size={17} className="spin"/>:<Globe2 size={17}/>} {busy?'正在发布…':'发布到摄影社区'}</button>
  </form>}
 </Modal>;
}
