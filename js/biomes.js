// Земли похода: у каждой — своя почва, свет, туман, декор и частицы в воздухе.
// В забеге земли сменяются по актам: волны 1–10, 11–15, 16–20, дальше каждые 5 волн.

export const BIOMES = {
  grave: {
    id: 'grave', name: 'Пепельный погост', icon: 'skull',
    ground: { base: '#211a11', patches: ['#2c3418', '#352614', '#1a2414', '#3a2f1c', '#22180e'], specks: ['#2e2818', '#1d1910', '#36321c', '#0d0b07', '#3a2c18'], grass: ['rgba(96,108,52,0.6)', 'rgba(124,110,60,0.5)'], stone: '#3a3428', tint: [1.45, 1.22, 1.18] },
    sky: '#07050a', fog: '#0b070c', fogK: 1, hemi: ['#7a7f9e', '#4a2422', 1.15], moon: ['#a9b6e6', 1.9], exposure: 1.55,
    rock: '#5a5448', decorTint: null, border: '#ff3040', air: 'ash',
  },
  frost: {
    id: 'frost', name: 'Ледяная пустошь', icon: 'snow',
    ground: { base: '#8c98a8', patches: ['#a8b4c4', '#7a8698', '#c4ccd8', '#6c7a8e', '#b0bccc'], specks: ['#dfe6f0', '#7a8696', '#f2f6fb', '#5e6a7c', '#c8d2de'], grass: ['rgba(90,100,90,0.45)', 'rgba(140,150,140,0.35)'], stone: '#6a7484', tint: [0.86, 0.9, 1.0] },
    sky: '#141c28', fog: '#26324a', fogK: 1.15, hemi: ['#b8c8ff', '#4a5068', 1.25], moon: ['#dfe8ff', 2.1], exposure: 1.25,
    rock: '#9aa6b8', decorTint: { color: '#e8f0ff', k: 0.5 }, border: '#6ad8ff', air: 'snow', shards: true,
  },
  ember: {
    id: 'ember', name: 'Огненный разлом', icon: 'flame',
    ground: { base: '#1e1410', patches: ['#2c1a12', '#140c0a', '#34201a', '#22140e', '#3a2418'], specks: ['#3a2418', '#080504', '#4a2a1a', '#120a08', '#2a1610'], grass: ['rgba(60,30,20,0.5)', 'rgba(80,40,24,0.4)'], stone: '#2a1e1a', tint: [1.1, 0.95, 0.9], lava: true },
    sky: '#0c0403', fog: '#2a0c06', fogK: 1.05, hemi: ['#a05040', '#3a0c06', 1.0], moon: ['#ff9a6a', 1.5], exposure: 1.5,
    rock: '#2e2422', decorTint: { color: '#2a1a16', k: 0.55 }, border: '#ff7a20', air: 'embers', lavaPools: true,
  },
};

export const BIOME_IDS = Object.keys(BIOMES);

// какой земле принадлежит волна: акт I — 1–10, II — 11–15, III — 16–20, дальше по 5 волн
export function actOf(wave) {
  if (wave <= 10) return 0;
  if (wave <= 15) return 1;
  if (wave <= 20) return 2;
  return 3 + Math.floor((wave - 21) / 5);
}
