// The Wrapped as a slideshow file (.pptx): one card per 16:9 slide, each a
// picture filling the slide, with the card's words as its alt text. Google
// Slides imports it (File > Import slides), and PowerPoint and Keynote open
// it. zip.js packs the files this lists. npm test reads them, so this imports
// nothing.

// a 16:9 slide in EMUs, as PowerPoint makes it
const SLIDE_W = 12192000;
const SLIDE_H = 6858000;
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
  'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
  'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
const TYPE = 'application/vnd.openxmlformats-officedocument.';
// the empty group every slide, layout, and master starts with
const GROUP = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
  '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';

// text as XML allows it, without characters XML has no place for
const esc = text => String(text)
  .replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
  .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const relationships = list => HEAD +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  list.map(([id, type, target]) => `<Relationship Id="${id}" Type="${type.startsWith('http') ? type : REL + type}" Target="${target}"/>`).join('') +
  '</Relationships>';

const scheme = 'solidFill><a:schemeClr val="phClr"/></a:solidFill';
const THEME = HEAD + `<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Wrapped"><a:themeElements>
<a:clrScheme name="Wrapped"><a:dk1><a:srgbClr val="0D1B3E"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="1F5FD1"/></a:dk2><a:lt2><a:srgbClr val="E8ECF2"/></a:lt2>
<a:accent1><a:srgbClr val="1F5FD1"/></a:accent1><a:accent2><a:srgbClr val="B3202E"/></a:accent2><a:accent3><a:srgbClr val="C3CAD6"/></a:accent3><a:accent4><a:srgbClr val="0D1B3E"/></a:accent4>
<a:accent5><a:srgbClr val="5A8FF0"/></a:accent5><a:accent6><a:srgbClr val="D9505C"/></a:accent6><a:hlink><a:srgbClr val="1F5FD1"/></a:hlink><a:folHlink><a:srgbClr val="B3202E"/></a:folHlink></a:clrScheme>
<a:fontScheme name="Wrapped"><a:majorFont><a:latin typeface="Segoe UI"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Segoe UI"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>
<a:fmtScheme name="Wrapped"><a:fillStyleLst><a:${scheme}><a:${scheme}><a:${scheme}></a:fillStyleLst>
<a:lnStyleLst><a:ln w="6350"><a:${scheme}></a:ln><a:ln w="12700"><a:${scheme}></a:ln><a:ln w="19050"><a:${scheme}></a:ln></a:lnStyleLst>
<a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>
<a:bgFillStyleLst><a:${scheme}><a:${scheme}><a:${scheme}></a:bgFillStyleLst></a:fmtScheme>
</a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`;

const MASTER = HEAD + `<p:sldMaster ${NS}><p:cSld><p:spTree>${GROUP}</p:spTree></p:cSld>` +
  '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>' +
  '<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>' +
  '<p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>';

const LAYOUT = HEAD + `<p:sldLayout ${NS} type="blank" preserve="1"><p:cSld name="Blank"><p:spTree>${GROUP}</p:spTree></p:cSld>` +
  '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>';

function slide (n, alt) {
  return HEAD + `<p:sld ${NS}><p:cSld><p:spTree>${GROUP}` +
    `<p:pic><p:nvPicPr><p:cNvPr id="2" name="Card ${n}" descr="${esc(alt)}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>` +
    '<p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>' +
    `<p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${SLIDE_W}" cy="${SLIDE_H}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>` +
    '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>';
}

/**
 * The files of a .pptx, for zipOf.
 * @param {{png: Uint8Array, alt: string}[]} cards - each card's picture and its words
 * @param {{title?: string, date?: Date}} [about]
 * @returns {{name: string, bytes: Uint8Array}[]}
 */
export function slidesOf (cards, { title = '', date = new Date() } = {}) {
  const encoder = new TextEncoder();
  const files = [];
  const add = (name, content) => files.push({ name, bytes: typeof content === 'string' ? encoder.encode(content) : content });
  const numbers = cards.map((card, i) => i + 1);

  add('[Content_Types].xml', HEAD +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="png" ContentType="image/png"/>' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    `<Override PartName="/ppt/presentation.xml" ContentType="${TYPE}presentationml.presentation.main+xml"/>` +
    `<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="${TYPE}presentationml.slideMaster+xml"/>` +
    `<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="${TYPE}presentationml.slideLayout+xml"/>` +
    `<Override PartName="/ppt/theme/theme1.xml" ContentType="${TYPE}theme+xml"/>` +
    `<Override PartName="/ppt/presProps.xml" ContentType="${TYPE}presentationml.presProps+xml"/>` +
    `<Override PartName="/ppt/viewProps.xml" ContentType="${TYPE}presentationml.viewProps+xml"/>` +
    `<Override PartName="/ppt/tableStyles.xml" ContentType="${TYPE}presentationml.tableStyles+xml"/>` +
    numbers.map(n => `<Override PartName="/ppt/slides/slide${n}.xml" ContentType="${TYPE}presentationml.slide+xml"/>`).join('') +
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
    `<Override PartName="/docProps/app.xml" ContentType="${TYPE}extended-properties+xml"/>` +
    '</Types>');
  add('_rels/.rels', relationships([
    ['rId1', 'officeDocument', 'ppt/presentation.xml'],
    ['rId2', 'http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', 'docProps/core.xml'],
    ['rId3', 'extended-properties', 'docProps/app.xml']
  ]));
  add('docProps/core.xml', HEAD +
    '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
    'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" ' +
    'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
    `<dc:title>${esc(title)}</dc:title>` +
    `<dcterms:created xsi:type="dcterms:W3CDTF">${date.toISOString().replace(/\.\d+Z$/, 'Z')}</dcterms:created>` +
    '</cp:coreProperties>');
  add('docProps/app.xml', HEAD +
    '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">' +
    `<Application>Scholars Bowl Wrapped</Application><Slides>${cards.length}</Slides></Properties>`);
  add('ppt/presentation.xml', HEAD + `<p:presentation ${NS}>` +
    '<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>' +
    (cards.length ? '<p:sldIdLst>' + numbers.map(n => `<p:sldId id="${255 + n}" r:id="rId${n + 5}"/>`).join('') + '</p:sldIdLst>' : '') +
    `<p:sldSz cx="${SLIDE_W}" cy="${SLIDE_H}"/><p:notesSz cx="6858000" cy="9144000"/>` +
    '</p:presentation>');
  add('ppt/_rels/presentation.xml.rels', relationships([
    ['rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'],
    ['rId2', 'theme', 'theme/theme1.xml'],
    ['rId3', 'presProps', 'presProps.xml'],
    ['rId4', 'viewProps', 'viewProps.xml'],
    ['rId5', 'tableStyles', 'tableStyles.xml'],
    ...numbers.map(n => ['rId' + (n + 5), 'slide', `slides/slide${n}.xml`])
  ]));
  add('ppt/presProps.xml', HEAD + `<p:presentationPr ${NS}/>`);
  add('ppt/viewProps.xml', HEAD + `<p:viewPr ${NS}/>`);
  // the table style PowerPoint starts with
  add('ppt/tableStyles.xml', HEAD + '<a:tblStyleLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>');
  add('ppt/theme/theme1.xml', THEME);
  add('ppt/slideMasters/slideMaster1.xml', MASTER);
  add('ppt/slideMasters/_rels/slideMaster1.xml.rels', relationships([
    ['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'],
    ['rId2', 'theme', '../theme/theme1.xml']
  ]));
  add('ppt/slideLayouts/slideLayout1.xml', LAYOUT);
  add('ppt/slideLayouts/_rels/slideLayout1.xml.rels', relationships([['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml']]));
  cards.forEach((card, i) => {
    const n = i + 1;
    add(`ppt/slides/slide${n}.xml`, slide(n, card.alt || ''));
    add(`ppt/slides/_rels/slide${n}.xml.rels`, relationships([
      ['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'],
      ['rId2', 'image', `../media/card${n}.png`]
    ]));
    add(`ppt/media/card${n}.png`, card.png);
  });
  return files;
}
