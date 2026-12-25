import { createClient } from '@supabase/supabase-js'

export function connectCloud({url,key},changed,identityChanged,applyChange,removeWish){
  const client=createClient(url,key,{auth:{detectSessionInUrl:false}})
  let online=false
  let owner
  client.auth.onAuthStateChange((event,session)=>{
    const next=session?.user.id??null
    if(next===owner)return
    owner=next
    // Avoid awaiting client calls inside the auth lock.
    setTimeout(()=>identityChanged(next),0)
  })
  client.channel('lotus-sky')
    .on('postgres_changes',{event:'INSERT',schema:'public',table:'lanterns'},changed)
    .on('postgres_changes',{event:'UPDATE',schema:'public',table:'lanterns'},e=>applyChange(e.new))
    .on('postgres_changes',{event:'DELETE',schema:'public',table:'lanterns'},e=>removeWish(e.old.id))
    .subscribe(status=>{
      online=status==='SUBSCRIBED'
      if(online)changed()
    })
  async function session(){
    const {data,error}=await client.auth.getSession()
    if(error)throw error
    return data.session
  }
  return {
    get online(){return online},
    async authorization(){
      const existing=await session()
      if(existing)return 'Bearer '+existing.access_token
      const {data,error}=await client.auth.signInAnonymously()
      if(error||!data.session)throw Error(error?.status===429?'rate':'auth')
      return 'Bearer '+data.session.access_token
    },
    async act(id,action){
      await this.authorization()
      const rpc=['support','fulfill'].includes(action)?'wish_action':'moderate_wish'
      const {data,error}=await client.rpc(rpc,{p_id:id,p_action:action}).abortSignal(AbortSignal.timeout(12000))
      if(error)throw error
      return data
    },
    async effects(ids){
      const {data,error}=await client.from('lanterns').select('id,lights,fulfilled_at').in('id',ids).abortSignal(AbortSignal.timeout(12000))
      if(error)throw error
      return data
    },
    async owned(after){
      const current=await session()
      if(!current)return []
      const {data,error}=await client.rpc('my_lanterns',{p_after:after}).abortSignal(AbortSignal.timeout(12000))
      if(error)throw error
      if((await session())?.user.id!==current.user.id)return []
      return data
    }
  }
}
