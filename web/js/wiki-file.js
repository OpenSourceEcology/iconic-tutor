// Names and links for putting a file on the OSE wiki.
// File names follow https://wiki.opensourceecology.org/wiki/Iconic_CAD_Naming_Convention
const WIKI = 'https://wiki.opensourceecology.org/index.php?title=', two = n => String(n).padStart(2, '0');
export const slug = text => String(text ?? '').normalize('NFKD').replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '').toLowerCase().slice(0, 60);
// ICHL_water_meter_schema_sam_122626.json
export const schemaFileName = (subject, by, date = new Date()) => `ICHL_${slug(subject) || 'module'}_schema_${slug(by) || 'name'}_${two(date.getMonth() + 1)}${two(date.getDate())}${two(date.getFullYear() % 100)}.json`;
export const uploadURL = name => `${WIKI}Special:Upload&wpDestFile=${encodeURIComponent(name)}`;
export const newSectionURL = page => `${WIKI}${encodeURIComponent(page.replace(/ /g, '_'))}&action=edit&section=new`;
export function saveFile(name, data) {
  const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(new Blob([`${JSON.stringify(data, null, 2)}\n`], {type: 'application/json'})), download: name});
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
