-- Godless Domain moved from the 2014 Cleric layout to the 2024 one: the
-- subclass starts at level 3 and gives features at 3, 6 and 17. Reach of the
-- Local God and Divine Strike are cut (Blessed Strikes covers the latter).
-- Rows are updated in place by name, not deleted and reinserted, so the
-- Feature Forge drafts linked from them (feature_draft_id) stay linked.
do $$
declare
  v_subclass_id uuid;
begin
  select id into v_subclass_id from homebrew_subclasses where slug = 'godless-domain';
  if v_subclass_id is null then
    raise notice 'godless-domain not found, nothing to do';
    return;
  end if;

  delete from homebrew_subclass_features
    where subclass_id = v_subclass_id
      and name in ('Reach of the Local God', 'Divine Strike');

  update homebrew_subclass_features set
    level = 3, sort_order = 0,
    description =
      'You gain domain spells at the cleric levels listed below. Once you gain a domain spell, you '
      || 'always have it prepared, and it doesn''t count against the number of spells you can prepare '
      || 'each day.' || E'\n\n'
      || '3rd: Charm Person, Compel Duel, Mirror Image, Fortune''s Favor' || E'\n'
      || '5th: Antagonize, Hunger of Hadar' || E'\n'
      || '7th: Aura of Life, Find Greater Steed' || E'\n'
      || '9th: Dominate Person, Reincarnate'
  where subclass_id = v_subclass_id and name = 'Domain Spells';

  update homebrew_subclass_features set
    level = 3, sort_order = 1,
    description =
      'You wish for your allies and enemies to see how superior you are to the gods. As an action, '
      || 'create a statue of light somewhere within 30 feet of you. Allies who can see the statue '
      || 'are empowered by your greatness: when they start their turn or walk within 15 feet of the '
      || 'statue, they gain 1d4 temporary hit points (no stacking). Enemies who start their turn or '
      || 'walk within 15 feet of the statue have disadvantage on checks involving sight. This effect '
      || 'lasts 1 minute. You can use this feature a number of times equal to your proficiency bonus, '
      || 'and you regain all expended uses when you finish a long rest.'
  where subclass_id = v_subclass_id and name = 'Witness My Superiority';

  update homebrew_subclass_features set
    level = 3, sort_order = 2,
    description =
      'You can use your Channel Divinity to make your very presence a sight to behold. As an action, '
      || 'choose any number of creatures within 30 feet of you. Each must make a Wisdom saving throw '
      || 'against your spell save DC or be charmed by you and incapacitated. You must concentrate on '
      || 'this, as if concentrating on a spell, for up to 1 minute.' || E'\n\n'
      || 'A creature that is charmed this way ends the effect if it takes damage from another creature, '
      || 'and it can repeat the saving throw at the end of each of its turns. As part of the same '
      || 'action, or at any time while the effect lasts, you can make charmed creatures bow down, '
      || 'forcing them prone. If you move more than 30 feet away from a charmed creature, the effect '
      || 'ends for it.'
  where subclass_id = v_subclass_id and name = 'Channel Divinity: Worship Me';

  update homebrew_subclass_features set
    level = 6, sort_order = 3,
    description =
      'You become empowered by your confidence. As a bonus action, you gain temporary hit points equal '
      || 'to 1d6 + your cleric level, and for 1 minute you are immune to the charmed, frightened and '
      || 'paralyzed conditions when they come from non physical means, such as a spell or a psychic '
      || 'attempt on your mind (you can still be paralyzed by a blow to the head). You can use this '
      || 'feature a number of times equal to your proficiency bonus, and you regain all expended uses '
      || 'when you finish a long rest.'
  where subclass_id = v_subclass_id and name = 'Self Empower';

  update homebrew_subclass_features set
    sort_order = 4
  where subclass_id = v_subclass_id and name = 'Blessing of the Almighty';
end $$;
