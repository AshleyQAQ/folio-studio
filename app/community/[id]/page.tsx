import Studio from '@/app/studio';
export const metadata={title:'摄影社区 · 折页 Folio',description:'翻阅摄影者分享的作品集，发现真实的故事与光影。'};
export default async function CommunityPage({params}:{params:Promise<{id:string}>}){const {id}=await params;return <Studio initialView="community" initialPostId={id}/>;}
