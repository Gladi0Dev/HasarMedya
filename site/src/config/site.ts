// Fixed settings. Editable content (contact email, intro audio, crew, games…)
// is managed from the admin panel: in Supabase when it's connected, otherwise
// in public/content/.

export const site = {
  name: 'HasarMedya',
  version: '0.5.0',

  // RAWG's free plan asks for a link back on every page that shows its data.
  rawgUrl: 'https://rawg.io'
}
