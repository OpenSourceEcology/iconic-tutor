// Read native, editable Google Slides shapes from a PowerPoint export.
import JSZip from '../vendor/jszip.min.mjs';

const children = (node, name) => Array.from(node.getElementsByTagNameNS('*',name));
export function presentationLink(value) {
  const url = new URL(value);
  const path = url.pathname.match(/^\/presentation\/d\/([A-Za-z0-9_-]+)(?:\/|$)/);
  if (url.origin !== 'https://docs.google.com' || !path) throw Error('Paste a Google Slides presentation link.');
  const slide = new URLSearchParams(url.hash.slice(1)).get('slide') || url.searchParams.get('slide') || '';
  const page = /^id\.[a-zA-Z0-9_-]+$/.test(slide) ? slide.slice(3) : '';
  const base = 'https://docs.google.com/presentation/d/'+path[1];
  return {source:base+'/edit'+(page?'#slide=id.'+page:''),exportUrl:base+'/export/pptx',page};
}
const decimal = '(?:\\d+(?:\\.\\d+)?|\\.\\d+)';
const stockLabel = new RegExp('^(MPL-(?:0[1-9]|[12]\\d|3[0-6])-[a-z0-9]+(?:-[a-z0-9]+)*)\\s*\\|\\s*('+decimal+')\\s*[x×]\\s*('+decimal+')\\s*[x×]\\s*('+decimal+')\\s*in$','i');
export function stock(text) {
  const fields = text.trim().match(stockLabel);
  if (!fields) throw Error('Use an MPL part ID, three actual dimensions and the unit in, as shown in the stock label.');
  const sizes = fields.slice(2).map(Number);
  if (!sizes.every(n => n > 0 && n <= 1200)) throw Error('Stock dimensions must be positive and at most 1,200 inches.');
  return {kind:'stock', id:'MPL-'+fields[1].slice(4).toLowerCase(),size:sizes};
}
function inches(text) {
  const match = text.trim().match(new RegExp('^('+decimal+')\\s*(in|ft|[″"”′\'’])$','i'));
  if (!match) throw Error('A truss dimension is missing its value or inch/foot unit.');
  return Number(match[1]) * (/^(ft|[′'’])$/i.test(match[2]) ? 12 : 1);
}
export function validateIcon(icon) {
  if(icon?.kind==='stock' && Array.isArray(icon.size) && icon.size.length===3)
    return stock(icon.id+' | '+icon.size.join(' x ')+' in');
  if(icon?.kind!=='truss') throw Error('Unsupported icon type.');
  const {count,pitch,span,height,facing}=icon;
  if(![count,pitch,span,height].every(Number.isFinite) || !Number.isInteger(count) || count<1 || count>48 ||
      pitch<4 || pitch>120 || span<12 || span>240 || height<4 || height>48 || !['left','right'].includes(facing))
    throw Error('Supported truss icons have 1–48 trusses, 4–120 in spacing, a 12–240 in single-chord span and 4–48 in height.');
  return {kind:'truss',id:'ICHL-068',count,pitch,span,height,facing};
}
function centerX(shape) {
  const xfrm = children(shape,'xfrm')[0];
  if (!xfrm) throw Error('Cannot read the facing from this icon.');
  return Number(children(xfrm,'off')[0].getAttribute('x')) + Number(children(xfrm,'ext')[0].getAttribute('cx'))/2;
}
export function readIcons(xml) {
  const doc = new DOMParser().parseFromString(xml,'application/xml');
  if(children(doc,'parsererror').length) throw Error('Invalid slide XML.');
  const icons = [];
  for(const group of children(doc,'grpSp')) {
    const shapes = new Map();
    for(const shape of Array.from(group.children).filter(el=>el.localName==='sp')) {
      const title=children(shape,'cNvPr')[0]?.getAttribute('title');
      if (title) shapes.set(title,shape);
    }
    if(!shapes.has('Truss span') && !shapes.has('Truss quantity')) continue;
    for (let parent = group; parent; parent = parent.parentElement) {
      if (parent.localName !== 'grpSp') continue;
      const properties = Array.from(parent.children).find(el=>el.localName==='grpSpPr');
      const transform = properties && children(properties,'xfrm')[0];
      if (transform && (Number(transform.getAttribute('rot')) || ['flipH','flipV'].some(k=>['1','true'].includes(transform.getAttribute(k)))))
        throw Error('Use an unrotated group and mirror the chord and web inside it to represent facing.');
    }
    const value = name => {
      const shape=shapes.get(name);
      if(!shape) throw Error('Missing truss field: '+name);
      return children(shape,'t').map(t=>t.textContent).join('').trim();
    };
    const chord=shapes.get('Top chord'),web=shapes.get('Truss web');
    if(!chord || !web) throw Error('The chord and web are needed to identify the truss facing.');
    const count=Number(value('Truss quantity')), pitch=inches(value('On-center spacing'));
    const span=inches(value('Truss span')), height=inches(value('Truss height'));
    icons.push(validateIcon({kind:'truss',count,pitch,span,height,facing:centerX(web)>centerX(chord)?'right':'left'}));
  }
  for(const shape of children(doc,'sp')){
    const label=children(shape,'t').map(t=>t.textContent).join('').trim();
    if(/^MPL-/i.test(label)) icons.push(stock(label));
  }
  if(!icons.length) throw Error('No editable stock labels or supported truss groups were found on this slide.');
  return icons;
}
export async function readDeck(file) {
  if (file.size>100_000_000) throw Error('Choose a presentation under 100 MB.');
  const zip=await JSZip.loadAsync(file);
  async function xml(path) {
    const entry=zip.file(path);
    if (!entry || entry._data?.uncompressedSize>8_000_000) throw Error('Missing or oversized slide document.');
    return entry.async('string');
  }
  const parse = str => new DOMParser().parseFromString(str,'application/xml');
  const manifest=parse(await xml('ppt/presentation.xml'));
  const rels=children(parse(await xml('ppt/_rels/presentation.xml.rels')),'Relationship');
  const targets=new Map(rels.map(r=>[r.getAttribute('Id'),r.getAttribute('Target')]));
  const paths=children(manifest,'sldId').map(el=>targets.get(el.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')));
  if (!paths.length || paths.some(p=>!/^slides\/slide\d+\.xml$/.test(p))) throw Error('Unsupported slide list.');
  async function locate(page) {
    // Google retains its slide object ID in the notes placeholder shape names.
    for (const entry of zip.file(/^ppt\/notesSlides\/notesSlide\d+\.xml$/)) {
      if (!(await xml(entry.name)).includes(';'+page+':notes')) continue;
      const file=entry.name.split('/').pop();
      for (const [index,path] of paths.entries()) {
        const relPath='ppt/slides/_rels/'+path.split('/').pop()+'.rels';
        if (!zip.file(relPath)) continue;
        const links=children(parse(await xml(relPath)),'Relationship');
        if(links.some(r=>r.getAttribute('Type')?.endsWith('/notesSlide') && r.getAttribute('Target')==='../notesSlides/'+file)) return index;
      }
      return -1;
    }
    return -1;
  }
  return {count:paths.length,slide:index=>xml('ppt/'+paths[index]),locate};
}

// Rectangular stock and the single-chord OSE OSB-web truss. Coordinates in inches.
// The pitch field is on-center. An icon's origin is its first web centerline.
export function membersFor(icon, origin, prefix) {
  const [x,y,z]=origin, members=[];
  if (!origin.every(Number.isFinite)) throw Error('Enter a physical X, Y and Z origin for each selected icon.');
  function add(label,dx,dy,dz,w,d,h) {
    members.push({id:prefix+' '+label,x_in:x+dx,y_in:y+dy,z_in:z+dz,width_in:w,depth_in:d,height_in:h,length_in:Math.max(w,d,h)});
  }
  if(icon.kind==='stock') {add(icon.id,0,0,0,...icon.size);return members;}
  const {span,height,count,pitch,facing}=icon;
  for(let i=0;i<count;i++){
    const web=i*pitch-7/32, lumber=facing==='right'?web-3.5:web+7/16;
    const block=(label,dx,dy,dz,w,d,h)=>add('T'+(i+1)+' '+label,dx,dy,dz,w,d,h);
    block('bottom chord',lumber,0,0,3.5,span,1.5);
    block('top chord',lumber,0,height-1.5,3.5,span,1.5);
    block('end block A',lumber,0,1.5,3.5,1.5,height-3);
    block('end block B',lumber,span-1.5,1.5,3.5,1.5,height-3);
    for(let start=0;start<span;start+=96){
      block('web '+(start/96+1),web,start,0,7/16,Math.min(96,span-start),height);
      if(start){
        const width=Math.min(start,span-start)<=96?12:6;
        block('splice '+start,facing==='right'?web-7/16:web+7/16,Math.min(span-width,start-width/2),1.75,7/16,width,height-3.5);
      }
    }
  }
  return members;
}
