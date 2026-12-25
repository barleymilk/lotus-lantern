-- Apply only to future writes. Private notes are stored separately.
alter table public.lanterns add constraint public_wish_content
  check (wish is null or regexp_replace(lower(wish), '[[:space:]]+', '', 'g')
    !~ '(https?://|www[.]|시발|씨발|개새끼|병신|좆같|죽어라)') not valid;
