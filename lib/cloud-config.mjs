// Only the publishable key is returned to the browser. Never forward a service key.
export function cloudConfig() {
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,'')
  const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()
  if(!url&&!key&&!process.env.VERCEL)return {mode:'local'}
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)){
    return {mode:'unavailable'}
  }
  return {mode:'supabase',url,key}
}
