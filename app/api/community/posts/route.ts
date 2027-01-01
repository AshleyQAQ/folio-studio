import {communityJson,communityError,listPosts,publishPost} from '@/lib/community';
export async function GET(req:Request) {try{return communityJson(await listPosts(req));}catch(e){return communityError(e);}}
export async function POST(req:Request) {try{return communityJson(await publishPost(req),201);}catch(e){return communityError(e);}}
