'use client';
import {useEffect,useState} from 'react';
import {ChevronLeft,ChevronRight,ArrowUpRight} from 'lucide-react';
import {Book,Photo} from '@/lib/types';
import {BookCanvas} from '@/components/common';
export default function Reader({book,photos}:{book:Book;photos:Photo[]}){const [index,setIndex]=useState(0),[single,setSingle]=useState(false),[half,setHalf]=useState(0);useEffect(()=>{const mq=matchMedia('(max-width:650px)');setSingle(mq.matches);const change=()=>setSingle(mq.matches);mq.addEventListener('change',change);return()=>mq.removeEventListener('change',change);},[]);
 const next=()=>{if(single&&half===0){setHalf(1);return;}setIndex(i=>Math.min(i+1,book.spreads.length-1));setHalf(0);};const prev=()=>{if(single&&half===1){setHalf(0);return;}setIndex(i=>Math.max(i-1,0));setHalf(single?1:0);};
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='ArrowRight'&&!(index===book.spreads.length-1&&(!single||half===1)))next();if(e.key==='ArrowLeft'&&!(index===0&&half===0))prev();};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);});
 return <div className="share-reader"><header><div><span className="eyebrow">FOLIO · A PERSONAL EDITION</span><h1>{book.title}</h1></div><a href="/" className="text-button">制作我的摄影集 <ArrowUpRight size={15}/></a></header><div className={single?'single-page-reader':''} data-half={half}><BookCanvas book={book} index={index} photos={photos}/></div><div className="page-controls"><button className="circle-button" disabled={index===0&&half===0} onClick={prev} aria-label="上一页"><ChevronLeft size={20}/></button><span>{single?index*2+half+1:index+1} / {book.spreads.length*(single?2:1)}</span><button className="circle-button" disabled={index===book.spreads.length-1&&(!single||half===1)} onClick={next} aria-label="下一页"><ChevronRight size={20}/></button></div><p className="share-credit">{book.author||'一位热爱记录的摄影者'} · 用折页装订记忆</p></div>;
}
