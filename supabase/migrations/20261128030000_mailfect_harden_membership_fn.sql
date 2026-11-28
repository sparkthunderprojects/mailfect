-- Only signed-in users need to evaluate brand membership (it is used by RLS policies).
revoke execute on function public.is_brand_member(uuid) from public, anon;
grant execute on function public.is_brand_member(uuid) to authenticated;
