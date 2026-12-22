// Drawn maps for the two examples. Colours come from CSS so they work at night.

import { trAll } from './i18n.js';

export const MAP_SIZE = { w: 1200, h: 800 };
const L = trAll({ sea: 'Nordsee', flats: 'Süderwatt', bank: 'Rabenplate', mainland: 'Festland', station: 'Hauptbahnhof', street: 'Gleisstraße', square: 'Vorplatz' });

const ISLAND = 'M150 372C158 330 205 300 262 296 330 290 372 262 446 258 540 252 610 282 700 272 790 262 868 236 948 262 1010 282 1042 330 1018 372 996 410 930 414 872 430 822 444 800 480 742 492 700 500 676 488 646 486L640 520H570L566 498C540 506 510 520 470 512 410 502 396 470 340 466 282 462 240 470 196 446 164 428 142 404 150 372Z';

const rabenoog = () => `
<rect class="m-sea" x="-600" y="-500" width="2400" height="1800"/>
<g class="m-depth"><path d="M-600 120C-200 60 100 190 420 150S900 40 1200 110 1600 60 1800 90"/><path d="M-600 40C-200 -10 100 110 420 70S900 -40 1200 30 1600 -20 1800 10"/><path d="M-600 -50C-200 -100 100 20 420 -20S900 -130 1200 -60 1600 -110 1800 -80"/></g>
<path class="m-flats" d="M-600 560C-300 520 -60 500 90 470 160 520 300 520 390 540 520 560 640 560 780 540 900 520 1000 470 1080 440 1200 420 1500 470 1800 450V700H-600Z"/>
<g class="m-creek"><path d="M604 540C610 600 560 640 600 700S700 760 720 820"/><path d="M604 580C680 590 720 570 790 600S900 640 960 620"/><path d="M590 650C500 660 440 620 360 650S220 690 160 670"/><path d="M700 740C780 720 820 690 880 700"/><path d="M300 540C290 580 250 600 220 650"/></g>
<g class="m-ripple"><path d="M150 560h30M196 584h24M260 610h30M420 590h28M450 700h30M330 700h24M820 660h30M930 560h26M1010 600h30M1040 520h26M880 580h22M500 610h26"/></g>
<path class="m-shore" d="${ISLAND}"/><path class="m-land" d="${ISLAND}"/>
<path class="m-dune" d="M168 360C190 326 236 312 290 308 350 302 392 276 452 272 540 266 612 296 702 286 792 276 866 250 942 276 976 288 998 308 1004 330 960 306 900 300 836 312 770 326 700 334 620 326 540 318 470 304 404 330 330 358 240 342 168 360Z"/>
<g class="m-dots"><path d="M210 336h1M240 328h1M280 322h1M330 312h1M380 306h1M430 290h1M480 284h1M530 288h1M590 300h1M650 304h1M710 300h1M770 294h1M830 284h1M890 278h1M940 292h1M255 338h1M355 320h1M455 300h1M560 302h1M680 312h1M800 298h1M910 294h1"/></g>
<g class="m-wood"><path d="M286 392c-8-14 4-26 16-22 4-14 26-14 28 0 14-4 24 10 14 22 6 12-8 20-18 14-6 10-22 8-24-2-14 2-22-4-16-12Z"/><path d="M842 356c-6-12 4-22 14-18 4-12 22-12 24 0 12-4 20 8 12 18 6 10-6 18-16 12-6 8-18 6-20-2-10 2-18-2-14-10Z"/></g>
<g class="m-field"><path d="M400 400l56-14M396 416l66-16M404 430l56-14M700 360l70-14M698 376l76-14M704 392l66-12M480 460l60-10M484 474l50-8"/></g>
<path class="m-road" d="M202 366C260 392 320 366 380 380 420 390 440 384 470 392 520 404 560 410 606 430 660 452 700 430 768 424 830 418 880 392 960 352M606 430V500"/>
<g class="m-house"><path d="M540 396h12v10h-12zM590 408h12v10h-12zM574 424h12v10h-12zM622 444h12v10h-12zM640 410h12v10h-12zM612 392h12v10h-12zM520 412h12v10h-12zM690 432h12v10h-12zM728 408h12v10h-12z"/></g>
<path class="m-mole" d="M560 506C548 556 566 574 588 578M650 500C664 548 654 570 634 578"/>
<path class="m-ferry" d="M610 590C640 640 760 680 850 690S980 700 1034 716"/>
<path class="m-plate" d="M900 150C930 110 1050 108 1080 146 1096 176 1030 196 980 192S880 184 900 150Z"/>
<path class="m-main" d="M-600 772C-300 756 0 782 240 770S700 790 940 768 1300 742 1800 760V1400H-600Z"/><path class="m-dike" d="M-600 780C-300 764 0 790 240 778S700 798 940 776 1300 750 1800 768"/>
<g class="m-text"><text x="560" y="150" font-size="38">${L.sea}</text><text x="286" y="600" font-size="25">${L.flats}</text><text x="650" y="246" font-size="34" class="big" transform="rotate(-3 650 246)">Rabenoog</text><text x="1002" y="228" font-size="17">${L.bank}</text><text x="330" y="798" font-size="21">${L.mainland}</text></g>
<g class="m-compass" transform="translate(110 130)"><circle r="44"/><path d="M0-58 9-9 0 0-9-9Z" class="n"/><path d="M0 58 9 9 0 0-9 9ZM-58 0-9-9 0 0-9 9ZM58 0 9-9 0 0 9 9Z"/><text y="-66" text-anchor="middle" font-size="19">N</text></g>
<g class="m-scale" transform="translate(76 730)"><path d="M0 0h60M120 0h60"/><path d="M60 0h60" class="alt"/><text x="0" y="-12" font-size="15">0</text><text x="180" y="-12" text-anchor="end" font-size="15">3 km</text></g>`;

/* The short story: a station, its tracks and the street behind it. */
const TRACKS = [330, 384, 438, 492, 546];
const bahnhof = () => `
<rect class="m-paper" x="-600" y="-500" width="2400" height="1800"/>
<g class="m-block"><path d="M-40 60H150V190H-40ZM180 60H400V160H180ZM430 60H620V190H430ZM660 60H880V170H660ZM910 60H1240V190H910ZM-40 220H120V330H-40ZM170 200H330V330H170ZM-40 360H120V520H-40ZM170 370H330V500H170ZM-40 640H190V780H-40ZM220 660H420V780H220ZM460 640H690V780H460ZM730 660H960V780H730ZM1000 640H1240V780H1000Z"/></g>
<g class="m-wood"><path d="M206 560c-8-14 4-26 16-22 4-14 26-14 28 0 14-4 24 10 14 22 6 12-8 20-18 14-6 10-22 8-24-2-14 2-22-4-16-12Z"/><path d="M842 226c-6-12 4-22 14-18 4-12 22-12 24 0 12-4 20 8 12 18 6 10-6 18-16 12-6 8-18 6-20-2-10 2-18-2-14-10Z"/></g>
<path class="m-hall" d="M400 270H620V600H400Z"/><path class="m-roof" d="M620 296H1040V580H620Z"/>
<g class="m-track">${TRACKS.map((y) => `<path d="M650 ${y}H1900"/>`).join('')}</g>
<g class="m-step">${TRACKS.map((y) => `<path d="M650 ${y}H1900"/>`).join('')}</g>
<g class="m-plate"><path d="M650 350H1010V364H650ZM650 404H1010V418H650ZM650 458H1010V472H650ZM650 512H1010V526H650Z"/></g>
<path class="m-ferry" d="M296 334C298 354 326 350 350 351S400 380 440 400M600 436C690 470 780 476 862 468"/>
<g class="m-text"><text x="415" y="252" font-size="34" class="big">${L.station}</text><text x="176" y="350" font-size="19">${L.street}</text>${TRACKS.map((y, n) => `<circle cx="1072" cy="${y}" r="13" class="disc"/><text x="1072" y="${y + 6}" font-size="17" text-anchor="middle">${n + 1}</text>`).join('')}<text x="214" y="626" font-size="19">${L.square}</text></g>
<g class="m-compass" transform="translate(1110 130)"><circle r="44"/><path d="M0-58 9-9 0 0-9-9Z" class="n"/><path d="M0 58 9 9 0 0-9 9ZM-58 0-9-9 0 0-9 9ZM58 0 9-9 0 0 9 9Z"/><text y="-66" text-anchor="middle" font-size="19">N</text></g>
<g class="m-scale" transform="translate(76 730)"><path d="M0 0h60M120 0h60"/><path d="M60 0h60" class="alt"/><text x="0" y="-12" font-size="15">0</text><text x="180" y="-12" text-anchor="end" font-size="15">90 m</text></g>`;

const MAPS = { rabenoog, bahnhof };
/** The drawing behind an image address like builtin:rabenoog. */
export const mapArt = (image) => (MAPS[String(image).split(':')[1]] || rabenoog)();
