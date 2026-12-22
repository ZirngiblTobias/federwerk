// Drawn portraits and place vignettes. Everything is SVG made from a few
// parameters, so every character and place has a picture before the author
// uploads one. All drawings use a 100 x 100 box.

import { esc, raw, trAll } from './lib.js';

export const SKINS = [
  ['#F7D8C4', '#E4B69C'], ['#EFC3A4', '#D79F7E'], ['#DBA47E', '#BC8259'],
  ['#B97F57', '#96603C'], ['#8C583A', '#6C4028'], ['#623E2C', '#482B1E'],
];
export const HAIR_COLORS = ['#231B20', '#54352A', '#8A5A35', '#B4502A', '#DDB15C', '#9C9AA1', '#ECE9EA'];
export const TOP_COLORS = ['#1F3A5F', '#17708F', '#2F5D50', '#8E2B3E', '#C9862B', '#5A4A78', '#3A3238', '#E9E2DC'];
export const BACK_COLORS = ['#F2B8B5', '#F6CF8E', '#BFE0DC', '#B9D3EE', '#D9C7EA', '#F3D9CE', '#CFD8C0', '#E3DDE2'];

export const HAIRS = trAll({
  short: 'Kurz', parted: 'Seitenscheitel', messy: 'Zerzaust', bob: 'Bob', long: 'Lang', bun: 'Dutt',
  curls: 'Locken', braid: 'Zopf', bangs: 'Pony', wreath: 'Haarkranz', bald: 'Glatze',
});
export const BEARDS = trAll({ none: 'Ohne', stubble: 'Stoppeln', full: 'Vollbart', moustache: 'Schnauzer', goatee: 'Kinnbart' });
export const HATS = trAll({ none: 'Ohne', captain: 'Schiffermütze', beanie: 'Wollmütze', brim: 'Hut', hood: 'Kapuze' });
export const TOPS = trAll({ sweater: 'Pullover', turtleneck: 'Rollkragen', shirt: 'Hemd', coat: 'Mantel', clerical: 'Priesterkragen', apron: 'Schürze', jacket: 'Jacke' });

const HAIR_BACK = {
  bob: 'M26 46C23 20 39 11 50 11S77 20 74 46L76 63C70 69 62 67 60 62L40 62C38 67 30 69 24 63Z',
  long: 'M26 46C22 18 38 10 50 10S78 18 74 46L79 88C70 94 62 92 60 84L40 84C38 92 30 94 21 88Z',
  braid: 'M27 44C24 19 39 12 50 12S76 19 73 44L70 60 30 60Z',
  bangs: 'M26 46C23 20 39 11 50 11S77 20 74 46L75 58C70 62 63 61 61 56L39 56C37 61 30 62 25 58Z',
  bun: 'M28 46C25 21 39 15 50 15S75 21 72 46L69 54 31 54Z',
};
const HAIR_FRONT = {
  short: 'M29.5 43C26 22 41 15 52 16 66 17 74 26 70.5 43 69.500 37 67.500 33 63 31.500 54 34 43 33.500 37 30.500 33 33 31 37 29.500 43Z',
  parted: 'M29.500 44C25 21 40 14 53 15 68 16 75 27 70.500 44 70 37 67 31 60.500 27 51 34 39 34.500 34.500 32.500 32 35 30.500 39 29.500 44Z',
  messy: 'M29 44C23 33 28 21 33 21 32 15 42 13 45 16 50 10 60 12 61 16 69 14 75 23 72 29 76 35 72 41 71 44 70 38 68 34 65 32L61 35 58 30 52 35 48 30 43 35 39 30C34 33 31 37 29 44Z',
  bob: 'M30 42C31 26 42 20 51 20 62 20 70 27 70 42 66 35 60 31 54 28 47 35 36 34 30 42Z',
  long: 'M29.500 46C30 28 40 19 50 19 60 19 70 28 70.500 46 68 38 60 32 50 23 41 32 32 38 29.500 46Z',
  braid: 'M29.500 43C28 25 40 17 50 17 62 17 72 25 70.500 43 66 35 60 30 57 24 48 32 35 32 29.500 43Z',
  bangs: 'M29.500 43C28 24 40 18 50 18S72 24 70.500 43L68 38C62 36 58 37.500 50 37.500S38 36 32 38Z',
  bun: 'M29.500 44C28 27 40 19 50 19S72 27 70.500 44C67 34 59 27 50 26 41 27 33 34 29.500 44Z',
  wreath: 'M29 47C26 39 27 32 31 28 32 33 32.500 38 32 46ZM71 47C74 39 73 32 69 28 68 33 67.500 38 68 46Z',
};

/** Returns the inside of a 100 x 100 portrait as an SVG string. */
export function portraitInner(p = {}) {
  const [skin, shade] = SKINS[p.skin ?? 1] || SKINS[1];
  const hair = esc(p.hair || HAIR_COLORS[1]);
  const top = esc(p.topColor || TOP_COLORS[0]);
  const bg = esc(p.back || BACK_COLORS[7]);
  const style = p.style || 'short';
  const beard = p.beard || 'none';
  const hat = p.hat || 'none';
  const cut = p.top || 'sweater';
  const o = [];
  o.push(`<rect width="100" height="100" fill="${bg}"/>`);
  if (HAIR_BACK[style]) o.push(`<path d="${HAIR_BACK[style]}" fill="${hair}"/><path d="${HAIR_BACK[style]}" fill="#000" opacity=".16"/>`);
  if (hat === 'hood') o.push(`<path d="M20 84C14 40 30 8 50 8S86 40 80 84Z" fill="${top}"/><path d="M20 84C14 40 30 8 50 8S86 40 80 84Z" fill="#000" opacity=".22"/>`);

  // Shoulders and neck
  o.push(`<path d="M8 101C9 81 26 76 40 71.500L60 71.500C74 76 91 81 92 101Z" fill="${top}"/>`);
  o.push('<path d="M60 71.500C74 76 91 81 92 101L66 101C70 90 66 80 60 71.500Z" fill="#000" opacity=".14"/>');
  o.push(`<path d="M41.500 58H58.500V71C58.500 78 41.500 78 41.500 71Z" fill="${skin}"/><path d="M41.500 63.500C46 69.500 54 69.500 58.500 63.500V71C58.500 78 41.500 78 41.500 71Z" fill="${shade}"/>`);

  // Clothing details
  if (cut === 'turtleneck') o.push(`<path d="M39 66.500C44 71 56 71 61 66.500L63.500 77C57 82 43 82 36.500 77Z" fill="${top}"/><path d="M39 66.500C44 71 56 71 61 66.500L62 71C56 75.500 44 75.500 38 71Z" fill="#fff" opacity=".18"/>`);
  if (cut === 'sweater') o.push(`<path d="M37.500 72.500C42 80 58 80 62.500 72.500L66 74.500C60 85.500 40 85.500 34 74.500Z" fill="#fff" opacity=".2"/>`);
  if (cut === 'shirt') o.push('<path d="M41 69.500 50 80 40 87 34 73.500Z" fill="#fff"/><path d="M59 69.500 50 80 60 87 66 73.500Z" fill="#E7E1E5"/>');
  if (cut === 'coat') o.push(`<path d="M41 71 50 82 59 71 62 101H38Z" fill="#F2ECEE"/><path d="M40.500 70 50 101H28L30 75Z" fill="${top}"/><path d="M59.500 70 50 101H72L70 75Z" fill="${top}"/><path d="M40.500 70 30 75 33 86 40 84 38 90 50 101Z" fill="#fff" opacity=".16"/><path d="M59.500 70 70 75 67 86 60 84 62 90 50 101Z" fill="#000" opacity=".16"/>`);
  if (cut === 'clerical') o.push('<path d="M40 67C45 71.500 55 71.500 60 67L61.500 74.500C55 79.500 45 79.500 38.500 74.500Z" fill="#1E181C"/><path d="M45.500 70C48 71 52 71 54.500 70L54.800 76.800C52 77.800 48 77.800 45.200 76.800Z" fill="#fff"/>');
  if (cut === 'apron') o.push(`<path d="M37.500 72C42 79 58 79 62.500 72L64 74C60 82 40 82 36 74Z" fill="#fff" opacity=".22"/><path d="M34 73.500 38 72 42 89H58L62 72 66 73.500 63 101H37Z" fill="#F3E9DD"/><path d="M58 89 62 72 66 73.500 63 101H54Z" fill="#000" opacity=".1"/>`);
  if (cut === 'jacket') o.push('<path d="M40 70C41 76 46 80 50 81 54 80 59 76 60 70L64 72.500C63 82 55 87 50 88 45 87 37 82 36 72.500Z" fill="#fff" opacity=".2"/><path d="M50 82V101" stroke="#fff" stroke-opacity=".55" stroke-width="1.600" stroke-dasharray="2 1.400"/>');

  // Head
  o.push(`<ellipse cx="30.500" cy="46" rx="3.600" ry="5.200" fill="${skin}"/><ellipse cx="69.500" cy="46" rx="3.600" ry="5.200" fill="${shade}"/>`);
  o.push(`<path d="M31 40C31 23 40 19 50 19S69 23 69 40C69 57 61 68.500 50 68.500S31 57 31 40Z" fill="${skin}"/>`);
  o.push(`<path d="M55 19.500C64 21 69 26 69 40 69 57 61 68.500 50 68.500 57 61 60.500 52 59.500 41 59 32 57.500 25 55 19.500Z" fill="${shade}" opacity=".62"/>`);
  if (p.old) o.push(`<path d="M37.500 50.500C39 52 41 52.500 43 52M57 52C59 52.500 61 52 62.500 50.500M43 55C41.500 57 41 59.500 41.500 61.500M57 55C58.500 57 59 59.500 58.500 61.500M43 30.500C47 29.500 53 29.500 57 30.500" fill="none" stroke="${shade}" stroke-width="1.300" stroke-linecap="round"/>`);

  // Face
  const brow = p.brows || (['#ECE9EA', '#DDB15C'].includes(p.hair) ? '#A98F86' : hair);
  o.push(`<path d="M38.500 39.500C40.500 37.800 43.500 37.600 46 38.800M54 38.800C56.500 37.600 59.500 37.800 61.500 39.500" fill="none" stroke="${esc(brow)}" stroke-width="2" stroke-linecap="round"/>`);
  o.push('<ellipse cx="42.500" cy="44.500" rx="1.900" ry="2.300" fill="#241820"/><ellipse cx="57.500" cy="44.500" rx="1.900" ry="2.300" fill="#241820"/>');
  o.push(`<path d="M50.500 44.500C50.300 47.500 49.300 50 48 51.600 49 52.900 51.300 53 52.300 52" fill="none" stroke="${shade}" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"/>`);
  const mouth = { calm: 'M45.500 59.200H54.500', smile: 'M44.500 57.800C47.500 61.200 52.500 61.200 55.500 57.800', smirk: 'M45 59.600C48 60.400 52 59.600 55.500 57.600' }[p.mouth || 'calm'];

  // Beard sits below the mouth line, so the mouth is drawn last
  const full = 'M31 45C31 63 40 74.500 50 74.500S69 63 69 45C67.500 51 64.500 54.500 60 54.300 56 54 53 53.200 50 55 47 53.200 44 54 40 54.300 35.500 54.500 32.500 51 31 45Z';
  if (beard === 'full') o.push(`<path d="${full}" fill="${hair}"/><path d="M58 54.200C64.500 54.500 67.500 51 69 45 69 63 60 74.500 50 74.500 56 69 59 62 58 54.200Z" fill="#000" opacity=".12"/>`);
  if (beard === 'stubble') o.push(`<path d="${full}" fill="${hair}" opacity=".26"/>`);
  if (beard === 'moustache') o.push(`<path d="M40 58.500C42 53.600 48 53.200 50 55 52 53.200 58 53.600 60 58.500 56 59.200 52.500 58 50 57 47.500 58 44 59.200 40 58.500Z" fill="${hair}"/>`);
  if (beard === 'goatee') o.push(`<path d="M43 61.500C46 64 54 64 57 61.500 57 68 54.500 72.500 50 72.500S43 68 43 61.500Z" fill="${hair}"/>`);
  if (beard !== 'moustache') o.push(`<path d="${mouth}" fill="none" stroke="${beard === 'full' ? '#7E3B3B' : '#A2524C'}" stroke-width="1.900" stroke-linecap="round"/>`);
  else o.push('<path d="M46 61.500H54" stroke="#A2524C" stroke-width="1.800" stroke-linecap="round"/>');

  // Hair in front
  if (style === 'curls') {
    const c = [[33, 30, 8], [30, 40, 6.500], [40, 21, 8.500], [50, 18, 9], [60, 21, 8.500], [67, 30, 8], [70, 40, 6.500], [45, 28, 6], [56, 28, 6]];
    o.push(`<g fill="${hair}">${c.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`);
    o.push('<g fill="#fff" opacity=".1"><circle cx="38" cy="19" r="4"/><circle cx="48" cy="15" r="4"/><circle cx="31" cy="28" r="3.500"/></g>');
  }
  if (style === 'bun') o.push(`<circle cx="50" cy="12.500" r="8.500" fill="${hair}"/><path d="M44 17.500C47 19.500 53 19.500 56 17.500" stroke="#000" stroke-opacity=".22" stroke-width="1.600" fill="none"/>`);
  if (HAIR_FRONT[style]) {
    o.push(`<path d="${HAIR_FRONT[style]}" fill="${hair}"/>`);
    if (style !== 'wreath') o.push('<path d="M36 25C40 20 46 18.500 51 18.500" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="2.600" stroke-linecap="round"/>');
  }
  if (style === 'braid') o.push(`<path d="M68 52C74 56 74 62 70 65 76 69 75 76 70 78 74 83 72 90 67 93 64 88 65 82 67 79 62 74 63 68 66 66 63 61 64 55 68 52Z" fill="${hair}"/><path d="M66 66 71 65M66.500 79 70.500 78" stroke="#000" stroke-opacity=".3" stroke-width="1.500"/>`);

  if (p.glasses) o.push('<g fill="#fff" fill-opacity=".2" stroke="#2A1A22" stroke-width="1.700"><rect x="35.500" y="39.500" width="12.500" height="10" rx="4.500"/><rect x="52" y="39.500" width="12.500" height="10" rx="4.500"/><path d="M48 43.500C49.300 42.600 50.700 42.600 52 43.500M35.500 43 31 42M64.500 43 69 42" fill="none"/></g>');

  if (hat === 'captain') o.push('<path d="M27 29C24 14 38 9 51 9.500 66 10 77 16 73 29 66 25 34 25 27 29Z" fill="#1C2A3C"/><path d="M27.500 26.500C36 22 64 22 72.500 26.500L72.500 32C64 28 36 28 27.500 32Z" fill="#111B28"/><path d="M31 31C40 27.500 60 27.500 69 31 66 37 34 37 31 31Z" fill="#0B121B"/><path d="M34 30.500C42 28.200 58 28.200 66 30.500" stroke="#C9A24A" stroke-width="1.500" fill="none"/><path d="M34 16C40 12 48 11.500 54 12" stroke="#fff" stroke-opacity=".2" stroke-width="2.400" stroke-linecap="round" fill="none"/>');
  if (hat === 'beanie') {
    const c = esc(p.hatColor || '#C1443C');
    o.push(`<path d="M28 33C26 13 40 8 50 8S74 13 72 33Z" fill="${c}"/><path d="M58 9C70 13 73 22 72 33H62C64 24 62 15 58 9Z" fill="#000" opacity=".14"/><path d="M26.500 27.500C40 24 60 24 73.500 27.500L73.500 36C60 32.500 40 32.500 26.500 36Z" fill="${c}"/><path d="M26.500 27.500C40 24 60 24 73.500 27.500L73.500 36C60 32.500 40 32.500 26.500 36Z" fill="#fff" opacity=".22"/>`);
  }
  if (hat === 'brim') o.push('<path d="M31 27C32 10 42 9 50 11 58 9 68 10 69 27Z" fill="#4A3B34"/><path d="M31 22.500C42 20 58 20 69 22.500L69 28C58 25.500 42 25.500 31 28Z" fill="#221A18"/><path d="M17 30C30 23 70 23 83 30 72 36.500 28 36.500 17 30Z" fill="#3A2D27"/>');
  if (hat === 'hood') o.push(`<path d="M29 58C24 26 38 15 50 15S76 26 71 58C76 46 80 22 50 9 20 22 24 46 29 58Z" fill="${top}"/>`);
  return o.join('');
}

/* ------------------------------------------------------------------ places */

export const VIGNETTES = trAll({
  island: 'Insel', lighthouse: 'Leuchtturm', harbour: 'Hafen', house: 'Haus', workshop: 'Werkstatt', inn: 'Wirtshaus',
  church: 'Kirche', office: 'Kontor', wreck: 'Wrack', mudflats: 'Watt', city: 'Stadt', forest: 'Wald', mountains: 'Berge',
  castle: 'Burg', room: 'Zimmer', kitchen: 'Küche', counter: 'Schalter', platform: 'Bahnsteig', desert: 'Wüste', space: 'Weltraum',
});

const SKY = (a, b, id) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><rect width="100" height="100" fill="url(#${id})"/>`;
let gid = 0;

export function vignetteInner(kind = 'house') {
  const g = 'v' + (++gid);
  const draw = {
    island: () => SKY('#8FC7DB', '#DDF0F0', g) + '<circle cx="74" cy="25" r="8" fill="#FFF6DC"/><path d="M0 58H100V100H0Z" fill="#2F7F9C"/><path d="M8 62C20 47 32 50 42 44 56 36 70 46 92 61 78 69 24 70 8 62Z" fill="#6F9A5B"/><path d="M8 62C24 70 78 69 92 61 82 74 20 75 8 62Z" fill="#EAD6A2"/><path d="M50 40C62 38 72 47 92 61 78 65 62 66 54 66 62 56 58 46 50 40Z" fill="#4F7C46"/><path d="M12 80C24 76 34 84 46 80M56 88C66 84 76 91 88 87" stroke="#BFE3EC" stroke-width="2.400" stroke-linecap="round" fill="none"/>',
    lighthouse: () => SKY('#1E2F55', '#6E6C98', g) + '<path d="M54 27 100 8V34Z" fill="#FFE9A6" opacity=".75"/><path d="M46 27 0 14V32Z" fill="#FFE9A6" opacity=".4"/><path d="M0 80C22 66 36 72 50 74S84 70 100 80V100H0Z" fill="#C6AE78"/><path d="M52 74C68 73 86 72 100 80V100H60C66 90 60 80 52 74Z" fill="#A48C5A"/><path d="M42 34H58L62 80H38Z" fill="#F4EEEA"/><path d="M51 34H58L62 80H53Z" fill="#CFC5C8"/><path d="M41 45H59L60 56H40ZM39 67H61L62 78H38Z" fill="#C9353F"/><path d="M52 45H59L60 56H52.500ZM53 67H61L62 78H53Z" fill="#982633"/><path d="M43 22H57V33H43Z" fill="#FFE59A"/><path d="M39 32H61V35.500H39ZM42 21 50 13 58 21Z" fill="#2A2233"/><path d="M50 22V33" stroke="#2A2233" stroke-width="1.600"/>',
    harbour: () => SKY('#A9CFE0', '#F1E3D2', g) + '<path d="M0 62H100V100H0Z" fill="#2D7591"/><path d="M62 24H66V66H62Z" fill="#5B4032"/><path d="M64 26 86 58H64Z" fill="#F6EFE6"/><path d="M62 30 44 58H62Z" fill="#D9CFC6"/><path d="M36 60H94L86 74H46Z" fill="#B53440"/><path d="M66 60H94L86 74H64C67 70 67 65 66 60Z" fill="#8C2431"/><path d="M36 60H94L93 63H37.500Z" fill="#fff"/><path d="M0 70H34V78H0Z" fill="#8A6A4C"/><path d="M4 78H9V100H4ZM24 78H29V100H24Z" fill="#5F4633"/><path d="M12 62H18V70H12Z" fill="#3A2B25"/><path d="M42 84C52 80 60 88 70 84S88 84 96 82M38 93C48 89 58 96 68 92" stroke="#A9D7E4" stroke-width="2.200" stroke-linecap="round" fill="none"/>',
    house: () => SKY('#B8D8E6', '#F5ECDD', g) + '<path d="M0 76H100V100H0Z" fill="#7FA064"/><path d="M22 46H70V82H22Z" fill="#F3E7D8"/><path d="M56 46H78V82H56Z" fill="#DCC9B4"/><path d="M14 48 38 22H66L86 48Z" fill="#A9402F"/><path d="M52 22H66L86 48H60Z" fill="#87301F"/><path d="M30 56H42V68H30Z" fill="#4C7E93"/><path d="M36 56V68M30 62H42" stroke="#fff" stroke-width="1.600"/><path d="M58 60H70V82H58Z" fill="#3E5F4F"/><path d="M60 20H67V32H60Z" fill="#6D4A3A"/>',
    workshop: () => SKY('#C8DCE4', '#F6EBDD', g) + '<path d="M0 80H100V100H0Z" fill="#B7A890"/><path d="M18 44H82V84H18Z" fill="#9C4A38"/><path d="M58 44H82V84H58Z" fill="#7C3728"/><path d="M12 46 50 14 88 46Z" fill="#4B3A3C"/><path d="M50 14 88 46H60Z" fill="#372A2E"/><circle cx="50" cy="35" r="8.500" fill="#FBF6EC" stroke="#D8A93F" stroke-width="2"/><path d="M50 35V29.500M50 35 54 37.500" stroke="#2A1A22" stroke-width="1.800" stroke-linecap="round"/><path d="M26 54H48V72H26Z" fill="#FFE2A0"/><path d="M37 54V72M26 63H48" stroke="#F6EFE6" stroke-width="1.800"/><path d="M58 54H72V84H58Z" fill="#2C4E63"/><circle cx="69" cy="70" r="1.500" fill="#E9C46A"/>',
    inn: () => SKY('#2A3358', '#7A6A92', g) + '<path d="M0 82H100V100H0Z" fill="#3B3346"/><path d="M14 46H86V86H14Z" fill="#E5D6C0"/><path d="M62 46H86V86H62Z" fill="#C2AF98"/><path d="M8 48 22 24H78L92 48Z" fill="#6B2F2A"/><path d="M62 24H78L92 48H68Z" fill="#4F211E"/><path d="M20 54H36V68H20ZM64 54H80V68H64Z" fill="#FFD56B"/><path d="M28 54V68M72 54V68" stroke="#7C4A2D" stroke-width="1.800"/><path d="M43 58H57V86H43Z" fill="#7C4A2D"/><path d="M46 62H54V72H46Z" fill="#FFD56B"/><path d="M46 28H54V44H46Z" fill="#F3E7D8"/><path d="M50 31V41M46.800 36.500C47 40 49 41 50 41S53 40 53.200 36.500M48 33.500H52" stroke="#1F3A5F" stroke-width="1.500" fill="none" stroke-linecap="round"/>',
    church: () => SKY('#AFCFE2', '#F2E6DA', g) + '<path d="M0 78C30 70 70 72 100 78V100H0Z" fill="#7F9E66"/><path d="M40 50H86V82H40Z" fill="#B65B43"/><path d="M66 50H86V82H66Z" fill="#934532"/><path d="M36 52 48 34H80L92 52Z" fill="#4A4654"/><path d="M20 38H42V82H20Z" fill="#C46A50"/><path d="M33 38H42V82H33Z" fill="#9F4D38"/><path d="M16 40 31 10 46 40Z" fill="#4A4654"/><path d="M31 10 46 40H34Z" fill="#363340"/><path d="M31 3V11M28 6H34" stroke="#D8A93F" stroke-width="1.800"/><path d="M27 48C27 44 35 44 35 48V56H27Z" fill="#2C3E50"/><path d="M52 60C52 55 60 55 60 60V72H52ZM70 60C70 55 78 55 78 60V72H70Z" fill="#F3DFA8"/>',
    office: () => SKY('#BFD2DD', '#EFE3D7', g) + '<path d="M0 82H100V100H0Z" fill="#8C8A92"/><path d="M22 86V38H30V30H38V22H46V15H54V22H62V30H70V38H78V86Z" fill="#8E3B34"/><path d="M50 15H54V22H62V30H70V38H78V86H56C60 60 58 34 50 15Z" fill="#6E2B27"/><path d="M30 44H40V56H30ZM45 44H55V56H45ZM60 44H70V56H60ZM30 62H40V74H30ZM60 62H70V74H60Z" fill="#F2E6CF"/><path d="M35 44V56M50 44V56M65 44V56M35 62V74M65 62V74" stroke="#5B2622" stroke-width="1.500"/><path d="M44 62H56V86H44Z" fill="#1F2E3E"/><path d="M45 30H55V37H45Z" fill="#E3B54D"/>',
    wreck: () => SKY('#7E93A8', '#D9D3CC', g) + '<path d="M0 66C30 60 66 62 100 68V100H0Z" fill="#CDB98C"/><path d="M0 84C30 76 60 88 100 80V100H0Z" fill="#8FB1B8"/><path d="M12 58 80 38 92 62C74 76 36 80 20 74Z" fill="#6E4334"/><path d="M50 47 80 38 92 62C80 71 64 76 48 77 58 68 58 56 50 47Z" fill="#4E2E25"/><path d="M12 58 80 38 81.500 42 13.500 62.500Z" fill="#9A6A4C"/><path d="M40 50 30 14M35 32 52 24M56 45 58 22" stroke="#4E3329" stroke-width="3" stroke-linecap="round"/><path d="M34 60 38 72M48 56 52 72M64 51 70 68" stroke="#2F1C18" stroke-width="2.200"/><path d="M16 24C19 21 21 22 22 24 23 22 26 21 28 24" stroke="#fff" stroke-width="1.700" fill="none" stroke-linecap="round"/>',
    mudflats: () => SKY('#C6D6DE', '#F3DFCB', g) + '<circle cx="24" cy="30" r="8" fill="#F9C784"/><path d="M0 48H100V100H0Z" fill="#A99A86"/><path d="M0 48H100V56C70 60 30 54 0 60Z" fill="#8E8272"/><path d="M58 48C46 56 72 62 54 70S30 84 44 100H78C62 86 88 78 78 66S72 54 66 48Z" fill="#7FB4C6"/><path d="M64 48C58 56 82 62 68 72S52 86 62 100H78C62 86 88 78 78 66S72 54 66 48Z" fill="#5C97AE"/><path d="M10 72C16 69 20 74 26 71M8 86C15 83 20 88 28 85M84 88C88 86 92 89 97 87" stroke="#7B6F60" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M34 38C37 35 39 36 40 38 41 36 44 35 46 38M52 30C55 27 57 28 58 30 59 28 62 27 64 30" stroke="#4B4350" stroke-width="1.700" fill="none" stroke-linecap="round"/>',
    city: () => SKY('#93AFCB', '#F4DFC9', g) + '<path d="M0 54H18V40H32V60H44V30L50 20 56 30V56H70V44H86V60H100V100H0Z" fill="#8296AE"/><path d="M0 100V66H14V56H34V72H48V60H66V74H80V62H100V100Z" fill="#33465E"/><path d="M50 100V60H66V74H80V62H100V100Z" fill="#25354A"/><path d="M19 61H23V66H19ZM27 61H31V66H27ZM19 71H23V76H19ZM53 65H57V70H53ZM60 65H64V70H60ZM60 76H64V81H60ZM85 67H89V72H85ZM92 77H96V82H92ZM5 76H9V81H5ZM36 80H40V85H36Z" fill="#FFD98A"/>',
    forest: () => SKY('#BCD9D2', '#EDF1DC', g) + '<path d="M0 74H100V100H0Z" fill="#5C7A46"/><path d="M20 24 38 72H2ZM80 20 100 74H60Z" fill="#6E9B7B"/><path d="M50 10 74 78H26Z" fill="#2F6149"/><path d="M50 10 74 78H54Z" fill="#214A38"/><path d="M26 34 46 84H6Z" fill="#3F7A5B"/><path d="M26 34 46 84H29Z" fill="#2F6149"/><path d="M78 38 96 86H60Z" fill="#3F7A5B"/><path d="M78 38 96 86H80Z" fill="#2F6149"/>',
    mountains: () => SKY('#A9C6E3', '#F6E7DC', g) + '<path d="M0 78 30 30 58 78Z" fill="#7E8FA8"/><path d="M30 30 58 78H36Z" fill="#65748D"/><path d="M30 78 66 18 100 74V84H30Z" fill="#5F6E88"/><path d="M66 18 100 74V84H68Z" fill="#47546C"/><path d="M66 18 77 36 70 34 66 40 60 34 56 35Z" fill="#fff"/><path d="M0 80C30 72 70 76 100 80V100H0Z" fill="#6D8C5A"/>',
    castle: () => SKY('#6D7FA8', '#EBC9B3', g) + '<path d="M0 84C26 66 74 66 100 84V100H0Z" fill="#53684A"/><path d="M22 44H78V80H22Z" fill="#A59BA0"/><path d="M56 44H78V80H56Z" fill="#857B82"/><path d="M14 30H18V34H22V30H26V34H30V30H34V82H14Z" fill="#B9AFB2"/><path d="M66 30H70V34H74V30H78V34H82V30H86V82H66Z" fill="#8D838A"/><path d="M38 38H42V42H46V38H50V42H54V38H58V42H62V46H38Z" fill="#A59BA0"/><path d="M43 82V66C43 58 57 58 57 66V82Z" fill="#3A2B2A"/><path d="M50 22V38M50 22 62 26 50 30Z" stroke="#C9353F" stroke-width="1.500" fill="#C9353F"/>',
    room: () => '<rect width="100" height="100" fill="#C46E5B"/><path d="M0 72H100V100H0Z" fill="#7A4A38"/><path d="M56 14H88V48H56Z" fill="#F7F1E8"/><path d="M59 17H85V45H59Z" fill="#7FB4CE"/><path d="M72 17V45M59 31H85" stroke="#F7F1E8" stroke-width="2.400"/><path d="M12 56H48V80H12Z" fill="#3C5A73"/><path d="M12 44C12 36 48 36 48 44V62H12Z" fill="#4F738F"/><path d="M8 54H16V82H8ZM44 54H52V82H44Z" fill="#2F485E"/><path d="M66 60H86V63H66ZM75 63H77V82H75Z" fill="#E1B77E"/><path d="M71 60 73 50H79L81 60Z" fill="#FFE6A8"/>',
    kitchen: () => '<rect width="100" height="100" fill="#E9C98B"/><path d="M0 74H100V100H0Z" fill="#A8693F"/><path d="M34 12H66V44H34Z" fill="#FBF4E4"/><path d="M37 15H63V41H37Z" fill="#8FBFD0"/><path d="M50 15V41M37 28H63" stroke="#FBF4E4" stroke-width="2.200"/><path d="M28 10H36L32 40H26ZM64 10H72L74 40H68Z" fill="#B53440"/><path d="M4 16H24V44H4ZM76 16H96V44H76Z" fill="#4F7C6C"/><path d="M6 18H22V42H6ZM78 18H94V42H78Z" fill="#5F907E"/><path d="M0 56H100V62H0Z" fill="#F6EBD8"/><path d="M4 62H96V84H4Z" fill="#4F7C6C"/><path d="M50 62H96V84H50Z" fill="#3E6456"/><path d="M27 62V84M73 62V84" stroke="#33544A" stroke-width="1.600"/><path d="M14 44H30C31 52 28 56 22 56S13 52 14 44Z" fill="#B53440"/><path d="M30 47C36 46 36 53 29 52" stroke="#B53440" stroke-width="2" fill="none"/><path d="M19 39C17 36 21 34 19 31M25 39C23 36 27 34 25 31" stroke="#fff" stroke-width="1.700" stroke-linecap="round" fill="none"/><path d="M66 48H80V56H66Z" fill="#F6EBD8"/><path d="M80 50C85 49 85 55 80 54" stroke="#F6EBD8" stroke-width="1.800" fill="none"/>',
    counter: () => '<rect width="100" height="100" fill="#6F4A3A"/><path d="M0 0H100V66H0Z" fill="#8A5E49"/><g fill="#5A3A2E"><path d="M6 20H94V23.500H6ZM6 42H94V45.500H6Z"/><path d="M6 4H9V66H6ZM91 4H94V66H91ZM48.500 4H51.500V66H48.500Z"/></g><path d="M12 9H26V20H12Z" fill="#17708F"/><path d="M17 9V6.500H21V9" stroke="#17708F" stroke-width="1.800" fill="none"/><path d="M29 12H38V20H29Z" fill="#E3B54D"/><path d="M40 6 44 20H37Z" fill="#B53440"/><path d="M56 13C56 8 68 8 68 13V16H56ZM52 16H72V18.500H52Z" fill="#9C9AA1"/><path d="M75 8H88V20H75Z" fill="#8E3B34"/><path d="M75 13H88" stroke="#6E2B27" stroke-width="1.600"/><path d="M12 30H24V42H12Z" fill="#CDB98C"/><path d="M12 35H24M18 30V42" stroke="#A48C5A" stroke-width="1.400"/><path d="M28 26 33 42H27Z" fill="#2B66C4"/><path d="M36 33H46V42H36Z" fill="#4F7C6C"/><path d="M55 28H71V42H55Z" fill="#4C5C68"/><path d="M60 28V25H66V28" stroke="#4C5C68" stroke-width="1.800" fill="none"/><path d="M76 34 88 30V42H76Z" fill="#D8A93F"/><path d="M0 62H100V68H0Z" fill="#F1E3D2"/><path d="M0 68H100V100H0Z" fill="#A9402F"/><path d="M50 68H100V100H50Z" fill="#8C3324"/><path d="M10 74H42V94H10ZM58 74H90V94H58Z" fill="none" stroke="#6E2B27" stroke-width="1.700"/><path d="M42 62C42 55 58 55 58 62Z" fill="#E3B54D"/><path d="M50 56V53" stroke="#B98A2E" stroke-width="2.200" stroke-linecap="round"/>',
    platform: () => SKY('#A9C4D9', '#F3E4D3', g) + '<path d="M0 60H100V100H0Z" fill="#6E6A76"/><path d="M0 66H100V72H0Z" fill="#8D8994"/><path d="M0 66H100V67.500H0Z" fill="#F4EEEA"/><path d="M34 100 47 72H53L66 100Z" fill="#4C4853"/><path d="M39 100 48.500 72M61 100 51.500 72" stroke="#C9C3CC" stroke-width="2.200"/><path d="M41 92H59M43.500 85H56.500M45.500 79H54.500" stroke="#7B5A45" stroke-width="2.600"/><path d="M4 14H72L62 24H4Z" fill="#33465E"/><path d="M4 24H62V27H4Z" fill="#25354A"/><path d="M14 27H18V66H14ZM48 27H52V66H48Z" fill="#33465E"/><circle cx="33" cy="38" r="8" fill="#FBF6EC" stroke="#25354A" stroke-width="2"/><path d="M33 38V33M33 38 37 40" stroke="#25354A" stroke-width="1.800" stroke-linecap="round"/><path d="M76 34H96V46H76Z" fill="#2B66C4"/><path d="M85 46H87V66H85Z" fill="#33465E"/><path d="M88 37V43M88 37 84.500 41H89.500" stroke="#fff" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M22 54H44V57H22ZM24 57H26.500V66H24ZM39.500 57H42V66H39.500ZM22 47H44V50H22Z" fill="#8A5A35"/>',
    desert: () => SKY('#F2B77C', '#FBE6C4', g) + '<circle cx="70" cy="28" r="9" fill="#FFF3D3"/><path d="M0 62C24 48 40 62 60 58S88 48 100 56V100H0Z" fill="#DDA15E"/><path d="M0 78C30 62 54 82 100 70V100H0Z" fill="#C6823F"/><path d="M22 74V52M22 64C16 64 15 60 15 56M22 60C28 60 29 56 29 53" stroke="#4E7A4E" stroke-width="4.500" stroke-linecap="round" fill="none"/>',
    space: () => '<rect width="100" height="100" fill="#1B1836"/><g fill="#fff"><circle cx="14" cy="18" r="1.300"/><circle cx="82" cy="14" r="1.600"/><circle cx="30" cy="70" r="1.200"/><circle cx="90" cy="58" r="1.300"/><circle cx="60" cy="88" r="1.500"/><circle cx="12" cy="88" r="1.200"/><circle cx="46" cy="12" r="1.100"/></g><circle cx="52" cy="50" r="24" fill="#D9704E"/><path d="M52 26A24 24 0 0 1 52 74C66 66 66 34 52 26Z" fill="#A94A3A"/><path d="M20 60C8 68 24 72 54 58S92 32 80 34" fill="none" stroke="#F1D7A2" stroke-width="4" stroke-linecap="round"/>',
  };
  return (draw[kind] || draw.house)();
}

/* ------------------------------------------------------------------ public */

const TILE = { item: '#C9862B', lore: '#5A4A78', group: '#8E2B3E', note: '#4C5C68' };

/** Picture of any entity as an SVG string (without the outer <svg>). */
export function pictureInner(e, iconPath) {
  if (e.image) return `<image href="${esc(e.image)}" width="100" height="100" preserveAspectRatio="xMidYMid slice"/>`;
  if (e.type === 'character') return portraitInner(e.portrait);
  if (e.type === 'place') return vignetteInner(e.vignette);
  const color = esc(e.color || TILE[e.type] || '#4C5C68');
  return `<rect width="100" height="100" fill="${color}"/><g transform="translate(26 26) scale(2)" fill="none" stroke="#fff" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round">${iconPath || ''}</g>`;
}

export function picture(e, iconPath, cls = 'pic') {
  return raw(`<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true">${pictureInner(e, iconPath)}</svg>`);
}
