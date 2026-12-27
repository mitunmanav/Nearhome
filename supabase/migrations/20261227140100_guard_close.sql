-- Applied only after the new site is live. It closes the five old visitor functions that the new
-- reserve_visit replaces. Run this migration after the deploy, not before.

revoke execute on function
  public.reserve_visitor_try(), private.reserve_visitor_try(),
  public.reserve_visitor_recipe(), private.reserve_visitor_recipe(),
  public.reserve_visitor_voice(), private.reserve_visitor_voice(),
  public.reserve_visitor_questions(), private.reserve_visitor_questions(),
  public.reserve_visitor_practice(), private.reserve_visitor_practice()
from public, anon, authenticated;
