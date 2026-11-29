// Builds one culture's name scheme from plain data - no bundler features, so
// the lab's worldgen (Node) builds exactly the same schemes as the site does.
//
//   shared   src/data/place-names.json (people patterns, place generators, gods)
//   language one of src/data/place-languages/*.json (a region or an old tongue)
//   people   one of src/data/place-peoples/*.json, or null for humans
//
// See placeNames.js for what the pieces mean.

// Invented sounds: the syllable pools that coin a name with no meaning (Temdag, Kelcombe).
const COINED = new Set(['nA', 'nB'])

export function buildCultureScheme(shared, language, people = null) {
  // A region (Heartland, Padian...) builds places only from real words that say something in English:
  // Black Lake, Ashford, Belograd. The old tongues are invented and keep their coined sounds.
  const realWords = language.kind === 'region'
  const parts = { ...shared.parts, ...language.parts }
  // The old tongues only have a mixed list of personal names; regions only
  // have gendered ones. Each fills in for the other.
  parts.gM ??= parts.person ?? []
  parts.gF ??= parts.person ?? []
  if (!language.parts.person) parts.person = [...parts.gM, ...parts.gF]

  const generators = { ...shared.generators, ...language.generators }
  for (const [gen, extra] of Object.entries(people?.branches ?? {})) {
    if (generators[gen]) generators[gen] = { ...generators[gen], branches: [...generators[gen].branches, ...extra] }
  }
  if (realWords) {
    for (const [key, gen] of Object.entries(generators)) {
      const branches = gen.branches.filter((b) => !b.seq.some((p) => COINED.has(p)))
      if (branches.length) generators[key] = { ...gen, branches }
    }
  }
  // In a region a people's flair only reaches its people's names (Gisli Steamgauge); its place words are
  // invented, so they stay out of the region's place names.
  const blendParts = people && realWords
    ? Object.fromEntries(Object.entries(people.parts).filter(([k]) => !COINED.has(k) && k !== 'mod' && !(k in shared.meanings)))
    : people?.parts

  return {
    id: `places-${language.id}+${people?.id ?? ''}`,
    elide: Boolean(language.elide),
    lower: language.lower,
    // Real-word names stay easy to read: no single word past this many letters (Kongskaupang is out).
    maxWord: language.maxWord ?? (realWords ? 10 : undefined),
    // Reroll names whose pieces meet badly (see nameSchemes.js).
    checks: true,
    meanings: shared.meanings,
    parts,
    generators,
    blend: people ? { mix: people.mix ?? 0.25, parts: blendParts } : null,
  }
}
