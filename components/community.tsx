'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {ArrowUpRight,ArrowLeft,ArrowRight,Bookmark,BookOpen,Check,Copy,Download,Flag,Heart,Loader2,MessageCircle,Plus,RefreshCw,Search,Send,Trash2,Users,X} from 'lucide-react';
import {AccountUser} from '@/lib/auth-types';
import {CommunityPost,CommunityComment,CommunityDetail} from '@/lib/community-types';
import {api} from '@/lib/client';
import {exportBookPdf} from '@/lib/render';
import {BookCanvas,Modal} from './common';
import './community.css';

type Props={user:AccountUser|null;onLogin:()=>void;onPublish:()=>void;onCreate:()=>void;onDiscover:()=>void;initialPostId?:string;refreshKey?:number};
type Filter='all'|'saved'|'mine';
const categories=['全部','风景','建筑','街头','人像','旅行','日常','黑白','其他'];
const date=(value:string)=>new Intl.DateTimeFormat('zh-CN',{month:'long',day:'numeric'}).format(new Date(value));
function Avatar({name,color,className=''}:{name:string;color:string;className?:string}){return <span className={`community-avatar ${className}`} style={{backgroundColor:color||'#d8dfce'}}>{name.slice(0,1)}</span>;}

export default function Community({user,onLogin,onPublish,onCreate,onDiscover,initialPostId,refreshKey=0}:Props){
 const [posts,setPosts]=useState<CommunityPost[]>([]),[cursor,setCursor]=useState<string|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const [filter,setFilter]=useState<Filter>('all'),[sort,setSort]=useState('latest'),[category,setCategory]=useState('全部'),[query,setQuery]=useState(''),[search,setSearch]=useState('');
 const [selectedId,setSelectedId]=useState(initialPostId||''),[author,setAuthor]=useState<CommunityPost['author']|null>(null),[reactionBusy,setReactionBusy]=useState<string[]>([]),[notice,setNotice]=useState('');
 const requestSeq=useRef(0),opened=useRef(initialPostId||'');
 useEffect(()=>{const timer=setTimeout(()=>setSearch(query),300);return()=>clearTimeout(timer);},[query]);
 useEffect(()=>{if(initialPostId&&initialPostId!==opened.current){opened.current=initialPostId;setSelectedId(initialPostId);}},[initialPostId]);
 useEffect(()=>{if(notice){const timer=setTimeout(()=>setNotice(''),5000);return()=>clearTimeout(timer);}},[notice]);
 const load=useCallback(async(next?:string)=>{
  const seq=++requestSeq.current;setLoading(true);setError('');
  const params=new URLSearchParams({filter,sort});if(category!=='全部')params.set('category',category);if(search)params.set('q',search);if(author)params.set('author',author.username);if(next)params.set('cursor',next);
  try{const d=await api<{posts:CommunityPost[];nextCursor:string|null}>(`/api/community/posts?${params}`);if(seq!==requestSeq.current)return;setPosts(p=>next?[...p,...d.posts.filter(x=>!p.some(old=>old.id===x.id))]:d.posts);setCursor(d.nextCursor);}
  catch(e){if(seq===requestSeq.current)setError((e as Error).message);}finally{if(seq===requestSeq.current)setLoading(false);}
 },[filter,sort,category,search,author]);
 useEffect(()=>{load();return()=>{requestSeq.current++;};},[load,user?.id,refreshKey]);
 const update=(id:string,patch:Partial<CommunityPost>)=>setPosts(p=>p.map(x=>x.id===id?{...x,...patch}:x));
 const open=(id:string)=>{setSelectedId(id);history.replaceState(null,'',`/community/${id}`);};
 const close=()=>{setSelectedId('');history.replaceState(null,'','/');};
 async function react(post:CommunityPost,kind:'like'|'save'){
  if(!user){onLogin();return;}const key=post.id+kind;if(reactionBusy.includes(key))return;setReactionBusy(v=>[...v,key]);
  try{const d=await api<Pick<CommunityPost,'likeCount'|'saveCount'|'liked'|'saved'>>(`/api/community/posts/${post.id}/reaction`,'PUT',{kind,active:!(kind==='like'?post.liked:post.saved)});update(post.id,d);if(kind==='save')setNotice(d.saved?'已收藏，可在“我的收藏”找到':'已取消收藏');}
  catch(e){setNotice((e as Error).message);}finally{setReactionBusy(v=>v.filter(x=>x!==key));}
 }
 function selectFilter(value:Filter){if(value!=='all'&&!user){onLogin();return;}setAuthor(null);setFilter(value);}
 return <div className="workspace community-workspace">
  <section className="community-intro"><div><span className="eyebrow">THROUGH EACH OTHER’S EYES</span><h1>你的所见，<em>也让我们看见。</em></h1><p>一本摄影集，一段故事。在这里，遇见与你同频的目光。</p><div className="community-intro-actions"><button className="primary" onClick={onPublish}><Plus size={17}/> 发布我的作品集</button><button className="text-button" onClick={onDiscover}>寻找摄影灵感 <ArrowUpRight size={16}/></button></div></div><div className="community-collage" aria-hidden="true"><img src="/demo/07.jpg" alt=""/><img src="/demo/05.jpg" alt=""/><div><span>SEE • FEEL • SHARE</span><BookOpen size={23}/><b>让故事，被看见</b></div></div></section>
  <div className="community-layout"><section className="community-feed">
   <div className="community-feed-top"><div className="community-view-tabs">{([{value:'all',label:'社区动态'},{value:'saved',label:'我的收藏'},{value:'mine',label:'我的发布'}] as const).map(f=><button key={f.value} className={filter===f.value?'active':''} onClick={()=>selectFilter(f.value)}>{f.label}</button>)}</div><button className="icon-button" onClick={()=>load()} disabled={loading} aria-label="刷新社区"><RefreshCw size={16} className={loading?'spin':''}/></button></div>
   {author&&<div className="community-author-filter"><Avatar name={author.name} color={author.avatarColor}/><div><b>{author.name}的公开作品</b><p>{author.bio||`@${author.username}`}</p></div><button className="icon-button" onClick={()=>setAuthor(null)} aria-label="清除作者筛选"><X size={15}/></button></div>}
   <div className="community-categories">{categories.map(c=><button key={c} onClick={()=>setCategory(c)} className={c===category?'active':''}>{c}</button>)}</div>
   <div className="community-search-row"><label><Search size={16}/><input aria-label="搜索社区作品" value={query} onChange={e=>setQuery(e.target.value)} placeholder="搜索摄影集、故事或作者"/></label><select aria-label="社区排序" value={sort} onChange={e=>setSort(e.target.value)}><option value="latest">最新发布</option><option value="popular">最受喜欢</option></select></div>
   {error?<div className="community-error" role="alert">{error}<button onClick={()=>load()}>重新加载</button></div>:null}
   <div className="community-post-grid">{posts.map(post=><article className="community-post" key={post.id}>
    <div className="community-post-author"><button className="community-author-button" onClick={()=>{setAuthor(post.author);setFilter('all');}}><Avatar name={post.author.name} color={post.author.avatarColor}/><span><b>{post.author.name}</b><small>{date(post.createdAt)} · {post.category}</small></span></button><span className="community-original-tag">摄影集</span></div>
    <button className="community-post-image" onClick={()=>open(post.id)} aria-label={`翻阅 ${post.title}`}><img src={post.cover.src} alt={post.cover.title||post.title} loading="lazy"/><span><BookOpen size={14}/>{post.photoCount} 张作品<ArrowUpRight size={15}/></span></button>
    <div className="community-post-copy"><button onClick={()=>open(post.id)}><h2>{post.title}</h2></button>{post.caption&&<p>{post.caption}</p>}</div>
    <div className="community-post-actions"><button aria-label={`${post.liked?'取消点赞':'点赞'} ${post.title}`} aria-pressed={post.liked} className={post.liked?'liked':''} disabled={reactionBusy.includes(post.id+'like')} onClick={()=>react(post,'like')}><Heart size={18} fill={post.liked?'currentColor':'none'}/><span>{post.likeCount||'喜欢'}</span></button><button aria-label={`评论 ${post.title}`} onClick={()=>open(post.id)}><MessageCircle size={18}/><span>{post.commentCount||'评论'}</span></button><button aria-label={`${post.saved?'取消收藏':'收藏'} ${post.title}`} aria-pressed={post.saved} className={post.saved?'saved':''} disabled={reactionBusy.includes(post.id+'save')} onClick={()=>react(post,'save')}><Bookmark size={18} fill={post.saved?'currentColor':'none'}/><span>{post.saveCount||'收藏'}</span></button><button className="community-open-book" onClick={()=>open(post.id)}>翻阅 <ArrowUpRight size={16}/></button></div>
   </article>)}</div>
   {loading&&<div className="community-loading"><Loader2 size={19} className="spin"/>正在收集新的目光…</div>}
   {!loading&&!error&&!posts.length&&<div className="community-empty"><BookOpen size={38}/><span className="eyebrow">EVERY STORY STARTS SOMEWHERE</span><h3>{filter==='saved'?'把喜欢的摄影集，留在这里':filter==='mine'?'你的第一段故事，还未启封':search||category!=='全部'||author?'这里暂时没有匹配的作品':'第一本摄影集，等你来翻开'}</h3><p>{filter==='saved'?'浏览社区，点击书签收藏，下次回来继续欣赏。':'上传你自己的摄影作品，认真编排，再让大家看见。精选图库已准备好，随时去寻找灵感。'}</p><div><button className="primary" onClick={filter==='saved'?()=>selectFilter('all'):onPublish}>{filter==='saved'?'看看社区动态':'分享我的作品'}</button><button className="secondary" onClick={onDiscover}>欣赏精选摄影</button></div></div>}
   {cursor&&!loading&&<button className="secondary community-load-more" onClick={()=>load(cursor)}>再看一些作品 <ArrowRight size={16}/></button>}
  </section><aside className="community-aside"><span className="eyebrow">A PLACE FOR YOUR STORIES</span><h3>让摄影，<br/>拥有书的分量。</h3><img src="/demo/01.jpg" alt="透过山间的柔和光线"/><p>从作品库里的散落光影，到可以被翻阅、被记住的故事。</p><button className="secondary full" onClick={onCreate}>去我的工作室 <ArrowUpRight size={15}/></button><div className="community-guide"><h4>在这里，慢慢看</h4><p><Heart size={15}/> 一颗心，回应一份认真。</p><p><Bookmark size={15}/> 收藏摄影集，留下灵感。</p><p><MessageCircle size={15}/> 留下具体、友善的感受。</p></div><p className="community-copyright">每份作品都属于它的创作者。仅在作者开放时提供下载。</p></aside></div>
  {notice&&<div className="community-notice" role="status">{notice}</div>}
  {selectedId&&<PostDetail id={selectedId} user={user} onLogin={onLogin} onClose={close} onChanged={patch=>update(selectedId,patch)} onWithdrawn={()=>{setPosts(p=>p.filter(x=>x.id!==selectedId));close();setNotice('作品集已从社区撤回，工作室里的原件保留。');}}/>}
 </div>;
}

function PostDetail({id,user,onLogin,onClose,onChanged,onWithdrawn}:{id:string;user:AccountUser|null;onLogin:()=>void;onClose:()=>void;onChanged:(p:Partial<CommunityPost>)=>void;onWithdrawn:()=>void}){
 const [detail,setDetail]=useState<CommunityDetail|null>(null),[comments,setComments]=useState<CommunityComment[]>([]),[commentCursor,setCommentCursor]=useState<string|null>(null),[index,setIndex]=useState(0),[error,setError]=useState(''),[busy,setBusy]=useState(''),[body,setBody]=useState(''),[note,setNote]=useState(''),[report,setReport]=useState(false),[reason,setReason]=useState('');
 const [single,setSingle]=useState(false),[half,setHalf]=useState(0);
 const reload=useCallback(async()=>{setError('');try{const [d,c]=await Promise.all([api<CommunityDetail>(`/api/community/posts/${id}`),api<{comments:CommunityComment[];nextCursor:string|null}>(`/api/community/posts/${id}/comments`)]);setDetail(d);setComments(c.comments);setCommentCursor(c.nextCursor);}catch(e){setError((e as Error).message);}},[id]);
 useEffect(()=>{reload();},[reload,user?.id]);
 useEffect(()=>{const mq=matchMedia('(max-width:650px)');setSingle(mq.matches);const f=()=>setSingle(mq.matches);mq.addEventListener('change',f);return()=>mq.removeEventListener('change',f);},[]);
 const next=()=>{if(single&&half===0){setHalf(1);return;}setIndex(i=>Math.min(i+1,(detail?.book.spreads.length||1)-1));setHalf(0);};
 const prev=()=>{if(single&&half===1){setHalf(0);return;}setIndex(i=>Math.max(0,i-1));setHalf(single?1:0);};
 const first=index===0&&half===0,last=index===(detail?.book.spreads.length||1)-1&&(!single||half===1);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if((e.target as HTMLElement).matches('input,textarea,select'))return;if(e.key==='ArrowRight'&&!last)next();if(e.key==='ArrowLeft'&&!first)prev();};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);});
 function changed(p:Partial<CommunityPost>){setDetail(d=>d?{...d,post:{...d.post,...p}}:d);onChanged(p);}
 async function react(kind:'like'|'save'){
  if(!user){onLogin();return;}if(!detail||busy)return;setBusy(kind);try{const d=await api<Pick<CommunityPost,'likeCount'|'saveCount'|'liked'|'saved'>>(`/api/community/posts/${id}/reaction`,'PUT',{kind,active:!(kind==='like'?detail.post.liked:detail.post.saved)});changed(d);}catch(e){setNote((e as Error).message);}finally{setBusy('');}
 }
 async function submitComment(e:React.FormEvent){e.preventDefault();if(!user){onLogin();return;}if(!body.trim()||busy)return;setBusy('comment');try{const r=await api<{comment:CommunityComment}>(`/api/community/posts/${id}/comments`,'POST',{body:body.trim()});setComments(c=>[...c,r.comment]);setBody('');changed({commentCount:(detail?.post.commentCount||0)+1});}catch(e){setNote((e as Error).message);}finally{setBusy('');}}
 async function downloadPdf(){if(!detail||busy)return;setBusy('正在准备摄影集');try{await api(`/api/community/posts/${id}/download`,'POST',{requestId:crypto.randomUUID()});await exportBookPdf(detail.book,detail.photos,n=>setBusy(`正在导出 ${n}/${detail.book.spreads.length}`));setNote('摄影集已导出');}catch(e){setNote((e as Error).message);}finally{setBusy('');}}
 return <Modal title={detail?.post.title||'翻开这本摄影集'} onClose={()=>{if(!busy.startsWith('正在'))onClose();}} wide>
  {error?<div className="community-empty compact"><h3>这本摄影集暂时无法打开</h3><p>{error}</p><button className="secondary" onClick={reload}>重试</button></div>:!detail?<div className="community-loading"><Loader2 size={20} className="spin"/>正在翻开这本书…</div>:<div className="community-detail">
   <div className="community-detail-author"><Avatar name={detail.post.author.name} color={detail.post.author.avatarColor}/><div><b>{detail.post.author.name}</b><small>@{detail.post.author.username} · {date(detail.post.createdAt)} · {detail.post.category}</small></div><button className="icon-button" aria-label="复制作品集链接" onClick={async()=>{try{await navigator.clipboard.writeText(new URL(`/community/${id}`,location.origin).href);setNote('链接已复制，朋友无需登录即可欣赏。');}catch{setNote('请复制浏览器地址栏中的链接。');}}}><Copy size={17}/></button></div>
   {detail.post.caption&&<p className="community-detail-story">{detail.post.caption}</p>}
   {detail.post.isOwner&&!!detail.post.reportCount&&<p className="community-owner-feedback">这本摄影集收到 {detail.post.reportCount} 条举报反馈。请检查作品的发布权与内容，必要时可在页面底部撤回。</p>}
   <div className="community-reader-stage"><div className={single?'single-page-reader':''} data-half={half}><BookCanvas book={detail.book} photos={detail.photos} index={index}/></div><div className="page-controls"><button className="circle-button" onClick={prev} disabled={first} aria-label="上一页"><ArrowLeft size={17}/></button><span>{single?index*2+half+1:index+1} / {detail.book.spreads.length*(single?2:1)}</span><button className="circle-button" onClick={next} disabled={last} aria-label="下一页"><ArrowRight size={17}/></button></div></div>
   <div className="community-detail-actions"><button className={detail.post.liked?'liked':''} onClick={()=>react('like')} disabled={!!busy} aria-label={detail.post.liked?'取消点赞':'喜欢这本书'}><Heart size={19} fill={detail.post.liked?'currentColor':'none'}/>{detail.post.likeCount} 喜欢</button><button className={detail.post.saved?'saved':''} onClick={()=>react('save')} disabled={!!busy} aria-label={detail.post.saved?'取消收藏':'收藏这本书'}><Bookmark size={18} fill={detail.post.saved?'currentColor':'none'}/>{detail.post.saveCount} 收藏</button>{detail.post.allowDownload&&<button onClick={downloadPdf} disabled={!!busy}><Download size={18}/>{busy.startsWith('正在')?busy:'下载摄影集 PDF'}</button>}</div>
   {detail.post.allowDownload&&<details className="community-originals"><summary>下载单张原照片 · {detail.photos.length} 张</summary><div>{detail.photos.map(p=><a key={p.id} href={`/api/community/posts/${id}/photos/${p.id}?download=1`} download><img src={p.src} alt=""/><span>{p.title}</span><Download size={14}/></a>)}</div></details>}
   {detail.post.author.bio&&<p className="community-author-bio">关于摄影者 · {detail.post.author.bio}</p>}
   <div className="community-comments-heading"><h3>留下你的感受 <span>{detail.post.commentCount}</span></h3><span>真诚交流，尊重创作</span></div>
   <form className="community-comment-form" onSubmit={submitComment}><textarea aria-label="评论内容" rows={2} maxLength={500} placeholder={user?'你最喜欢哪一张？试着说说原因。':'登录后，和摄影者聊聊这本书。'} value={body} onChange={e=>setBody(e.target.value)}/><div><small>{body.length}/500</small><button type={user?'submit':'button'} onClick={user?undefined:onLogin} className="primary small" disabled={!!busy||(!!user&&!body.trim())}>{busy==='comment'?<Loader2 size={15} className="spin"/>:<Send size={15}/>} {user?'发表评论':'登录后评论'}</button></div></form>
   <div className="community-comments">{comments.map(c=><article key={c.id}><Avatar name={c.author.name} color={c.author.avatarColor}/><div><header><b>{c.author.name}</b><span>{date(c.createdAt)}</span>{c.canDelete&&<button className="icon-button" aria-label={`删除评论 ${c.id}`} onClick={async()=>{if(!confirm('删除这条评论？'))return;try{await api(`/api/community/comments/${c.id}`,'DELETE');setComments(cs=>cs.filter(x=>x.id!==c.id));changed({commentCount:Math.max(0,detail.post.commentCount-1)});}catch(e){setNote((e as Error).message);}}}><Trash2 size={13}/></button>}</header><p>{c.body}</p></div></article>)}{!comments.length&&<p className="community-no-comments">还没有评论。第一份认真回应，也许就来自你。</p>}</div>
   {commentCursor&&<button className="text-button" onClick={async()=>{try{const r=await api<{comments:CommunityComment[];nextCursor:string|null}>(`/api/community/posts/${id}/comments?cursor=${encodeURIComponent(commentCursor)}`);setComments(c=>[...c,...r.comments.filter(x=>!c.some(old=>old.id===x.id))]);setCommentCursor(r.nextCursor);}catch(e){setNote((e as Error).message);}}}>查看更多评论</button>}
   <div className="community-detail-footer"><span>© {detail.post.author.name} · 作品权利归作者所有</span>{detail.post.isOwner?<button className="text-button danger" onClick={async()=>{if(!confirm('从社区撤回这本摄影集？工作室原件会保留，社区链接将失效。'))return;try{await api(`/api/community/posts/${id}`,'DELETE');onWithdrawn();}catch(e){setNote((e as Error).message);}}}>撤回发布</button>:<button className="text-button" onClick={()=>{if(!user){onLogin();return;}setReport(!report);}}><Flag size={13}/> 举报</button>}</div>
   {report&&<form className="community-report" onSubmit={async e=>{e.preventDefault();if(!reason.trim()||busy)return;setBusy('report');try{await api(`/api/community/posts/${id}/report`,'POST',{reason});setReport(false);setReason('');setNote('举报已记录，感谢你帮助维护社区。');}catch(e){setNote((e as Error).message);}finally{setBusy('');}}}><label>举报原因<textarea maxLength={500} required value={reason} onChange={e=>setReason(e.target.value)} placeholder="请说明涉及侵权、不当内容或骚扰的具体情况。"/></label><button className="secondary" disabled={!!busy}>提交举报</button></form>}
   {note&&<p className="community-detail-note" role="status">{note}</p>}
  </div>}
 </Modal>;
}
