export type Photo = {id:string; title:string; category:string; favorite:boolean; width:number; height:number; src:string; original:string; createdAt:string; demo?:boolean};
export type Theme = 'ivory'|'noir'|'journal';
export type Layout = 'cover'|'single'|'duo'|'editorial'|'grid'|'full';
export type Spread = {id:string; layout:Layout; photoIds:string[]; caption:string; chapter:string; fit:'contain'|'cover'; focusX:number; focusY:number};
export type Book = {id:string; title:string; subtitle:string; author:string; theme:Theme; spreads:Spread[]; createdAt:string; updatedAt:string; shareToken?:string|null};
export type LabelConfig = {title:string; subtitle:string; style:'ivory'|'white'|'noir'; detail:number; showPhoto:boolean};
export type ArtLabel = {id:string; photoId:string; title:string; config:LabelConfig; createdAt:string};
export const themes:Record<Theme,{name:string;paper:string;ink:string;muted:string;accent:string}> = {
  ivory:{name:'留白摄影书',paper:'#f7f5ef',ink:'#252923',muted:'#84877a',accent:'#96836a'},
  noir:{name:'黑白作品集',paper:'#20221e',ink:'#eeeee6',muted:'#969b8d',accent:'#b5b497'},
  journal:{name:'旅行杂志',paper:'#fcfaf5',ink:'#27352d',muted:'#8e9287',accent:'#ba513a'},
};
export function arrange(ids:string[]):Spread[]{
  if(!ids.length)return [];
  const spread=(layout:Layout,photoIds:string[],index:number):Spread=>({id:crypto.randomUUID(),layout,photoIds,caption:'',chapter:index===0?'序 · 沿途所见':'',fit:'contain',focusX:50,focusY:50});
  const result=[spread('cover',[ids[0]],0)];
  if(ids.length===1)return result;
  const modes:Layout[]=['editorial','duo','single','grid','full'];
  let i=0,n=0;
  while(i<ids.length){const mode=modes[n%modes.length];const count=mode==='editorial'?3:mode==='duo'?2:mode==='grid'?4:1;const part=ids.slice(i,i+count);result.push(spread(part.length===1?'single':mode,part,n+1));i+=count;n++;}
  return result;
}
