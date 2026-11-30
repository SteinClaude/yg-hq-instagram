// Zet één goedgekeurde reel (staande video, 9:16) uit een plaatsingspakket in de planning. (Sven, 29 nov 2026.)
//
//   node gereedschap/plan-reel.cjs <pakketmap> <datum> <tijd> <code> [--taal=en|nl] [--omslagms=6000] [--proef]
//   bv. node gereedschap/plan-reel.cjs pakketten/2026-12-01-R01 2026-12-01 12:00 R01 --proef
// Het script gebruikt sharp. Staat dat niet in deze map, wijs dan met NODE_PATH naar een map waar het wel staat
// (geen npm install hier: dat geeft een package-lock.json in een openbare map).
//
// Het pakket bevat <code>.mp4, omslag.jpg en bijschrift.txt.
//   * de video: MP4, H.264 + AAC (ook een stil spoor moet er zijn), 1080 x 1920, 3 tot 90 seconden, moov vooraan, zonder edit list;
//   * de omslag: JPEG 1080 x 1920. Die wordt het beeld in het raster; weigert Instagram hem, dan valt de automaat terug op het
//     videobeeld op --omslagms (standaard 6000 ms: midden in het stilstaande slotbeeld van de reclamevideo's, dat van 5,0 tot
//     6,9 s in beeld staat; op 7,4 s is de video al terug bij zijn eerste beeld). Geef hem bij een andere video altijd zelf mee;
//   * het bijschrift: tot 2200 tekens, tot 30 hashtags.
// Wat het doet: controleert de drie bestanden, kopieert de video naar beeld/berichten/<taal>/<code>.mp4 en de omslag naar
// beeld/berichten/<taal>/<code>-omslag.jpg, en zet één item in planning.json. De plaatscode (src/) hoeft er niet voor te veranderen:
// een item waarvan het eerste beeld op .mp4 eindigt, gaat als reel (zie src/plaatsen.cjs).
// Alleen gebruiken na "pakket OK <code>" van Andries voor deze ene video. Regel F: hoogstens één per dag, nooit een reeks in één keer;
// het script weigert daarom een dag waarop al iets gepland staat (het kijkt naar de geplande datum). Daarna committen en pushen.
// De tijd is een 'niet eerder dan': GitHub start het uurschema hier maar een paar keer per dag. Moet de video op een vast moment
// uit, start de workflow dan met de hand (Actions > Run workflow), minstens een kwartier na de push, en kijk eerst of de video en
// de omslag op hun openbare adres staan. Bij de eerste video: eerst de proefstand van de workflow (veld proefvideo), die niets plaatst.
// Niet mee naar deze map gaan een beeldbeschrijving (Instagram neemt die langs deze weg niet aan voor een reel) en alles wat
// verder in het pakket staat. De video komt altijd ook in het raster van het profiel.
// Muziek kan de automaat er niet bij zetten; wil Andries muziek uit de bibliotheek van Instagram, dan plaatst hij de video zelf in de app.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const sharp = require('sharp');

const WORTEL = path.join(__dirname, '..');
const [map, datum, tijd, code] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const PROEF = process.argv.includes('--proef');
const optie = (naam, standaard) => ((process.argv.find(a => a.startsWith(`--${naam}=`)) || `--${naam}=${standaard}`).split('=')[1] || '');
const TAAL = optie('taal', 'en').toLowerCase(), OMSLAG_MS = Number(optie('omslagms', '6000'));
const stop = m => { console.error('STOP: ' + m); process.exit(1); };
if (!map || !/^\d{4}-\d{2}-\d{2}$/.test(datum || '') || !/^\d{2}:\d{2}$/.test(tijd || '') || !/^[A-Z]{1,3}\d{2}$/.test(code || '')) {
  stop('gebruik: node gereedschap/plan-reel.cjs <pakketmap> <jjjj-mm-dd> <uu:mm> <CODE, bv. R01> [--taal=en|nl] [--omslagms=6000] [--proef]');
}
if (!['en', 'nl'].includes(TAAL)) stop(`--taal moet en of nl zijn, niet "${TAAL}"`);
if (!(OMSLAG_MS >= 0)) stop('--omslagms moet een getal zijn');
const MAP_BEELD = `berichten/${TAAL}`;

// Controleert de video met ffprobe; geeft een leesbare fout terug of null.
function controleerVideo(bestand) {
  let info;
  try { info = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', bestand], { encoding: 'utf8' })); }
  catch (e) { return `ffprobe kon ${path.basename(bestand)} niet lezen (staat ffmpeg op dit systeem?): ${e.message.split('\n')[0]}`; }
  const v = (info.streams || []).find(s => s.codec_type === 'video'), a = (info.streams || []).find(s => s.codec_type === 'audio');
  if (!v) return 'geen videospoor';
  if (v.codec_name !== 'h264') return `video moet H.264 zijn, is ${v.codec_name}`;
  if (v.width !== 1080 || v.height !== 1920) return `video is ${v.width}x${v.height}, verwacht 1080x1920 (9:16)`;
  if (v.pix_fmt !== 'yuv420p') return `kleurformaat is ${v.pix_fmt}, verwacht yuv420p`;
  if (!a) return 'geen geluidsspoor (ook een stil spoor moet er zijn, als AAC)';
  if (a.codec_name !== 'aac') return `geluid moet AAC zijn, is ${a.codec_name}`;
  const duur = Number(info.format && info.format.duration);
  if (!(duur >= 3 && duur <= 90)) return `duur is ${duur.toFixed(1)} s, voor een reel 3 tot 90 s`;
  if (duur * 1000 < OMSLAG_MS) return `het omslagmoment (${OMSLAG_MS} ms) valt na het eind van de video (${duur.toFixed(1)} s)`;
  if (fs.statSync(bestand).size > 100 * 1024 * 1024) return 'de video is groter dan 100 MB';
  const kop = fs.readFileSync(bestand).subarray(0, 4 * 1024 * 1024);
  const moov = kop.indexOf('moov'), mdat = kop.indexOf('mdat');
  if (moov < 0 || (mdat > -1 && moov > mdat)) return 'de moov-atom staat niet vooraan; opnieuw opslaan met ffmpeg -movflags +faststart';
  if (kop.indexOf('elst') > -1) return 'de video bevat een edit list; opnieuw opslaan met -movflags +faststart -use_editlist 0';
  return null;
}

(async () => {
  const lees = f => JSON.parse(fs.readFileSync(path.join(WORTEL, f), 'utf8'));
  const planning = lees('planning.json'), gedaan = lees('gedaan.json');
  const id = `${datum}-reel-${code.toLowerCase()}`;
  if ([...planning.items, ...gedaan.items].some(i => i.id === id)) stop(`id ${id} bestaat al`);
  // regel F: hoogstens één per dag
  const zelfdeDag = [...planning.items, ...gedaan.items].filter(i => (i.datum || String(i.id).slice(0, 10)) === datum);
  if (zelfdeDag.length) stop(`op ${datum} staat al iets gepland of geplaatst (${[...new Set(zelfdeDag.map(i => i.id))].join(', ')}); hoogstens één per dag`);
  const doelMap = path.join(WORTEL, 'beeld', MAP_BEELD);
  if (fs.existsSync(doelMap) && fs.readdirSync(doelMap).some(f => f.startsWith(code + '-') || f.startsWith(code + '.'))) stop(`code ${code} is al in gebruik`);

  const video = path.join(map, code + '.mp4'), omslag = path.join(map, 'omslag.jpg');
  if (!fs.existsSync(video)) stop(`${code}.mp4 ontbreekt in ${map}`);
  if (!fs.existsSync(omslag)) stop(`omslag.jpg ontbreekt in ${map}`);
  const fout = controleerVideo(video);
  if (fout) stop(`${code}.mp4: ${fout}`);
  const m = await sharp(omslag).metadata();
  if (m.format !== 'jpeg' || m.width !== 1080 || m.height !== 1920) stop(`omslag.jpg is ${m.format} ${m.width}x${m.height}, verwacht jpeg 1080x1920`);
  if (fs.statSync(omslag).size > 8 * 1024 * 1024) stop('omslag.jpg is groter dan 8 MB');

  const tekst = fs.readFileSync(path.join(map, 'bijschrift.txt'), 'utf8').replace(/^﻿/, '').replace(/\r\n?/g, '\n').replace(/\s+$/, '');
  const tags = (tekst.match(/#[\p{L}\p{N}_]+/gu) || []).length;
  if (!tekst) stop('bijschrift.txt is leeg');
  if (tekst.length > 2200) stop(`bijschrift is ${tekst.length} tekens (max 2200)`);
  if (tags > 30) stop(`bijschrift heeft ${tags} hashtags (max 30)`);

  const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 12);
  const relVideo = `${MAP_BEELD}/${code}.mp4`, relOmslag = `${MAP_BEELD}/${code}-omslag.jpg`;
  console.log(`video:  ${code}.mp4 -> beeld/${relVideo} (${fs.statSync(video).size} bytes, sha ${sha(video)})`);
  console.log(`omslag: omslag.jpg -> beeld/${relOmslag} (${fs.statSync(omslag).size} bytes, sha ${sha(omslag)}); terugval: videobeeld op ${OMSLAG_MS} ms`);
  const item = { id, datum, tijd, soort: 'bericht', taal: TAAL, beeld: [relVideo], titel: `Reel ${code}: ${tekst.split('\n')[0].slice(0, 60)}`,
    tekst, omslag: relOmslag, omslagMs: OMSLAG_MS, inhaaluren: 18, eenmalig: true };
  console.log(`\nitem ${id} op ${datum} ${tijd}: reel, bijschrift ${tekst.length} tekens en ${tags} hashtags`);
  console.log('\nBIJSCHRIFT:\n' + tekst);
  if (PROEF) return console.log('\n(proef: niets geschreven)');
  fs.mkdirSync(doelMap, { recursive: true });
  fs.copyFileSync(video, path.join(WORTEL, 'beeld', relVideo));
  fs.copyFileSync(omslag, path.join(WORTEL, 'beeld', relOmslag));
  planning.items.push(item);
  planning.items.sort((a, b) => (a.datum + a.tijd).localeCompare(b.datum + b.tijd));
  fs.writeFileSync(path.join(WORTEL, 'planning.json'), JSON.stringify(planning, null, 2) + '\n', 'utf8');
  console.log(`\nplanning.json bijgewerkt. Nu committen en pushen:\n  git add planning.json beeld/${relVideo} beeld/${relOmslag}`);
})().catch(e => stop(e.message));
