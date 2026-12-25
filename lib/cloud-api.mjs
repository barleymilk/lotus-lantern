export async function remote(config, request, {after,entry}){
  const headers={apikey:config.key}
  const options={headers,cache:'no-store',signal:AbortSignal.timeout(12000)}
  let path='lanterns?select=id,color,wish,nickname,created_at,lights,fulfilled_at&order=id.asc&limit=500&id=gt.'+after
  if(entry){
    const auth=request.headers.get('authorization')
    if(!auth?.startsWith('Bearer '))return {status:401,data:{}}
    headers.Authorization=auth
    headers['Content-Type']='application/json'
    path='rpc/light_lantern'
    options.method='POST'
    options.body=JSON.stringify({p_color:entry.color,p_share:entry.share,p_wish:entry.wish,p_token:entry.token,p_nickname:entry.nickname})
  }
  try{
    const response=await fetch(config.url+'/rest/v1/'+path,options)
    if(!response.ok){
      return {status:[400,401,403,409,429].includes(response.status)?response.status:502,data:{}}
    }
    const result=await response.json()
    const publicFields=({id,color,wish,nickname,created_at,lights,fulfilled_at})=>({id,color,wish,nickname,created_at,lights,fulfilled_at})
    return entry?{status:result.replay?200:201,data:publicFields(result)}:
      {status:200,data:result.map(publicFields)}
  }catch{return {status:503,data:{}}}
}
