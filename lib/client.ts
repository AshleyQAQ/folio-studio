export async function api<T>(url:string,method='GET',body?:unknown):Promise<T>{
 const r=await fetch(url,{method,headers:body instanceof FormData?undefined:body?{'Content-Type':'application/json'}:undefined,body:body instanceof FormData?body:body?JSON.stringify(body):undefined});
 const isJson=r.headers.get('content-type')?.includes('application/json');
 const data=isJson?await r.json() as T & {error?:string}:null;
 if(!r.ok)throw new Error(data?.error||(r.status===413?'文件过大，请选择 20 MB 以内的照片':'操作没有完成，请重试'));
 if(!data)throw new Error('服务暂时无法返回结果，请稍后再试');
 return data;
}
