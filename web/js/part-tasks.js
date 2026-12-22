// The purchasing list identifies candidates. Each still needs evidence of use.
const wallBom = 'https://docs.google.com/spreadsheets/d/1GqRsHKrpSahzMiWSgLGvGiv0XvfEQAaoPbE6rJ1ipnY/edit#gid=746796462&range=A';
export const tasks = [
  ['01-2x4x16-treated', 'Treated 2×4×16', 6, 'Can you identify this stock in the sill plate detail? Check nominal and measured dimensions separately.'],
  ['12-sill-gasket', 'Sill gasket', 7, 'Find a view of the sill joint. Which faces touch the gasket?'],
  ['16-beadboard', 'Beadboard', 17, 'Find a panel in a build photo. What distinguishes this finish from the exterior sheathing?'],
  ...[['2-5', '2½', 49], ['3', '3', 50], ['2', '2', 51]].map(([slug, label, row]) =>
    ['02-deck-screw-'+slug+'-in', label+'″ deck screw', row,
      'Compare rows 49–51. What evidence distinguishes this length from the other two? A blank quantity leaves use unresolved.'])
].map(([slug, title, row, question]) => ({id:'MPL-'+slug, title, sheet:'6-Walls', row, question, bom:wallBom+row}));

export async function loadPairs() {
  const response = await fetch('data/coach/part-pairs.json');
  if (!response.ok) throw new Error('Could not load the part comparisons.');
  return response.json();
}
