'use client';

import {useEffect, useRef, useState} from 'react';
import {ArrowRight, ArrowUpRight, Camera, ChevronLeft, ChevronRight, Expand, Leaf, Users} from 'lucide-react';
import sources from '@/lib/gallery-sources.json';
import {Modal} from './common';
import './discover.css';

type GalleryPhoto = (typeof sources)[number];

export default function Discover({onCreate, onCommunity}: {onCreate: () => void; onCommunity: () => void}) {
  const [category, setCategory] = useState('全部');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const galleryRef = useRef<HTMLElement>(null);
  const categories = ['全部', ...new Set(sources.map(photo => photo.category))];
  const filtered = sources.filter(photo => category === '全部' || photo.category === category);
  const selected = filtered.find(photo => photo.id === selectedId);
  const selectedIndex = filtered.findIndex(photo => photo.id === selectedId);
  const hero = sources.find(photo => photo.id === 'sunset') || sources[0];

  useEffect(() => {
    if (!selected) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft' && selectedIndex > 0) {
        event.preventDefault();
        setSelectedId(filtered[selectedIndex - 1].id);
      }
      if (event.key === 'ArrowRight' && selectedIndex < filtered.length - 1) {
        event.preventDefault();
        setSelectedId(filtered[selectedIndex + 1].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, selectedIndex, filtered]);

  const viewHero = () => {
    setCategory('全部');
    setSelectedId(hero.id);
  };

  return <div className="workspace discover-page">
    <section className="discover-intro" aria-labelledby="discover-title">
      <div className="discover-intro-copy">
        <span className="eyebrow"><span/> THE ART OF SEEING</span>
        <h1 id="discover-title">世界很大，<br/><em>一起慢慢看。</em></h1>
        <p>从一片海、一座城、一束光开始。<br/>欣赏不同的观看方式，也找到属于你的表达。</p>
        <div className="discover-intro-actions">
          <button className="primary" onClick={() => galleryRef.current?.scrollIntoView({behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start'})}>探索精选 <ArrowRight size={16}/></button>
          <button className="text-button" onClick={onCreate}>开始自己的创作 <ArrowUpRight size={16}/></button>
        </div>
        <span className="discover-edition">FOLIO SELECTION · VOL. 01</span>
      </div>
      <button className="discover-feature" onClick={viewHero} aria-label={`欣赏精选作品：${hero.title}`}>
        <img src={hero.src} alt={`${hero.title}，摄影：${hero.photographer}`} width={hero.width} height={hero.height}/>
        <span className="discover-feature-overlay"/>
        <span className="discover-feature-top"><span>本期选片</span><Expand size={17}/></span>
        <span className="discover-feature-caption"><span><small>LIGHT / LANDSCAPE</small><strong>{hero.title}</strong><span>摄影 · {hero.photographer}</span></span><ArrowUpRight size={25}/></span>
      </button>
    </section>

    <section ref={galleryRef} className="discover-gallery" aria-labelledby="discover-gallery-title">
      <div className="discover-gallery-heading">
        <div><span className="eyebrow">CURATED PHOTOGRAPHS</span><h2 id="discover-gallery-title">值得停留的画面</h2></div>
        <span className="discover-count">{filtered.length} 幅精选</span>
      </div>
      <div className="discover-curation-note"><Leaf size={15}/><span>策展精选 · 来源于公开授权图库 · 原作者署名见作品详情</span></div>
      <div className="discover-filters" role="group" aria-label="精选作品主题">
        {categories.map(item => <button key={item} aria-pressed={category === item} className={category === item ? 'active' : ''} onClick={() => setCategory(item)}>{item}</button>)}
      </div>
      <div className="discover-grid">
        {filtered.map((photo, index) => <GalleryCard key={photo.id} photo={photo} index={index} onSelect={() => setSelectedId(photo.id)}/>)}
      </div>
    </section>

    <section className="discover-community-invite">
      <div className="discover-invite-mark"><Users size={29} strokeWidth={1.3}/></div>
      <div><span className="eyebrow">A SHARED WAY OF SEEING</span><h2>好作品，自有回响。</h2><p>走进摄影社区，看见大家正在记录的生活，也让你的作品遇见欣赏它的人。</p></div>
      <button className="secondary" onClick={onCommunity}>看看大家的作品 <ArrowUpRight size={16}/></button>
    </section>
    <p className="discover-footer">本页为编辑选片，作品归原摄影者所有。社区内容由作者自主发布。</p>

    {selected && <Modal title={selected.title} onClose={() => setSelectedId(null)} wide>
      <div className="discover-detail">
        <div className="discover-detail-image"><img src={selected.src} alt={`${selected.title}，摄影：${selected.photographer}`} width={selected.width} height={selected.height}/></div>
        <div className="discover-detail-copy">
          <span className="discover-category">{selected.category} · 编辑选片</span>
          <h3>{selected.title}</h3>
          <p className="discover-detail-description">{selected.description}</p>
          <dl><div><dt>摄影者</dt><dd>{selected.photographer}</dd></div><div><dt>来源</dt><dd>{selected.source}</dd></div><div><dt>作品许可</dt><dd><a href={selected.licenseUrl} target="_blank" rel="noreferrer">{selected.license} <ArrowUpRight size={12}/></a></dd></div></dl>
          <a className="secondary full" href={selected.sourceUrl} target="_blank" rel="noreferrer">查看原作与署名 <ArrowUpRight size={15}/></a>
          <p className="discover-detail-note">中文标题为折页展签。点击来源可查看原始作品信息及许可记录。</p>
          <button className="text-button" onClick={() => {setSelectedId(null); onCreate();}}><Camera size={16}/> 用自己的照片开始创作</button>
        </div>
      </div>
      <div className="discover-detail-navigation"><button className="secondary small" disabled={selectedIndex <= 0} aria-label="上一幅精选作品" onClick={() => setSelectedId(filtered[selectedIndex - 1].id)}><ChevronLeft size={17}/> 上一幅</button><span>{selectedIndex + 1} / {filtered.length}</span><button className="secondary small" disabled={selectedIndex >= filtered.length - 1} aria-label="下一幅精选作品" onClick={() => setSelectedId(filtered[selectedIndex + 1].id)}>下一幅 <ChevronRight size={17}/></button></div>
    </Modal>}
  </div>;
}

function GalleryCard({photo, index, onSelect}: {photo: GalleryPhoto; index: number; onSelect: () => void}) {
  return <article className="discover-card">
    <button className="discover-card-image" onClick={onSelect} aria-label={`欣赏 ${photo.title}，摄影：${photo.photographer}`}>
      <img src={photo.src} alt={photo.title} width={photo.width} height={photo.height} loading={index > 2 ? 'lazy' : 'eager'}/>
      <span className="discover-card-expand"><Expand size={17}/></span>
      <span className="discover-card-number">{String(index + 1).padStart(2, '0')}</span>
    </button>
    <div className="discover-card-meta"><div><button onClick={onSelect}>{photo.title}</button><p>{photo.photographer}</p></div><span>{photo.category}</span></div>
  </article>;
}
