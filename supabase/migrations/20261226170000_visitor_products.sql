-- Three more paid things a visitor without an account can do: English in their own voice,
-- questions about the story, and practice calls with a computer helper.

-- Both functions of each pair work like reserve_visitor_recipe: the caller names no cost.

create function private.reserve_visitor_voice() returns void
language sql security definer set search_path = '' as $$
  select private.note_visitor(142, 1)
$$;
create function public.reserve_visitor_voice()
returns void language sql security invoker set search_path = '' as $$
  select private.reserve_visitor_voice()
$$;

create function private.reserve_visitor_questions() returns void
language sql security definer set search_path = '' as $$
  select private.note_visitor(300, 1)
$$;
create function public.reserve_visitor_questions()
returns void language sql security invoker set search_path = '' as $$
  select private.reserve_visitor_questions()
$$;

create function private.reserve_visitor_practice() returns void
language sql security definer set search_path = '' as $$
  select private.note_visitor(826, 1)
$$;
create function public.reserve_visitor_practice()
returns void language sql security invoker set search_path = '' as $$
  select private.reserve_visitor_practice()
$$;

revoke all on function
  private.reserve_visitor_voice(), public.reserve_visitor_voice(),
  private.reserve_visitor_questions(), public.reserve_visitor_questions(),
  private.reserve_visitor_practice(), public.reserve_visitor_practice()
from public, anon, authenticated;
grant execute on function
  private.reserve_visitor_voice(), public.reserve_visitor_voice(),
  private.reserve_visitor_questions(), public.reserve_visitor_questions(),
  private.reserve_visitor_practice(), public.reserve_visitor_practice()
to anon, authenticated;
