// Two walls read off the drawings Marcin Jakubowski picked as models, plus changes a builder might make to any wall.
const stud = [1.5, 3.5], M = (id, role, name, stock, at, size) => ({id, role, name, stock, at, size});

// File:Interiorwall4.png. Sizes the drawing gives as 13.743, 14.549, 13.708, 7.798 and 20.623 are taken as
// 13 3/4, 14 1/2, 13 3/4, 7 3/4 and 20 5/8, which is what the plates and studs around them add up to.
// The drawing does not say which face the beadboard is on. Here it is the back, away from the blocks, as its side view suggests.
export function interiorWall4() {
  const [t, d] = stud, up = (id, role, name, x, z, h) => M(id, role, name, '2x4', [x, 0, z], [t, d, h]), flat = (id, role, name, x, z, w) => M(id, role, name, '2x4', [x, 0, z], [w, d, t]);
  return {schema: 'ose.assembly/1', id: 'Interiorwall4', name: 'Inside door wall with beadboard', units: 'in', house: 'OSE wiki', status: 'Beadboard face to confirm', members: [
    flat('plate-left', 'bottom_plate', 'Bottom plate', 0, 0, 10.75), flat('plate-right', 'bottom_plate', 'Bottom plate', 42.75, 0, 5.25),
    up('stud-left', 'stud', 'Stud', 0, 1.5, 104.625), up('stud-right', 'stud', 'Stud', 46.5, 1.5, 104.625),
    up('door-left', 'side_stud', 'Door stud', 9.25, 1.5, 82.5), up('door-right', 'side_stud', 'Door stud', 42.75, 1.5, 82.5),
    flat('head', 'head', 'Flat header', 1.5, 84, 45), up('short-1', 'short_stud', 'Cripple', 15.25, 85.5, 20.625), up('short-2', 'short_stud', 'Cripple', 31.25, 85.5, 20.625),
    flat('top-1', 'top_plate', 'Plate', 0, 106.125, 48), flat('top-2', 'top_plate', 'Plate', 0, 107.625, 48), flat('top-3', 'top_plate', 'Plate', 0, 116.875, 48),
    ...[0, 15.25, 31.25, 46.5].map((x, i) => up(`upper-${i + 1}`, 'short_stud', 'Short stud', x, 109.125, 7.75)),
    M('block-1', 'block', 'Block', '2x4', [1.5, 0, 9.133], [7.75, 1.5, 3.5]), M('block-2', 'block', 'Block', '2x4', [44.25, 0, 9.133], [2.25, 1.5, 3.5]),
    M('beadboard', 'cover', 'Beadboard', '3/8 beadboard', [0, 3.5, 11.625], [48, .375, 96])]};
}

// File:Exteriorwall24.png. The frame is panel W16 of the Seed Eco-Home 4 model; the OSB comes from the drawing.
export function exteriorWall24(w16) {
  return {...w16, id: 'Exteriorwall24', name: 'Outside corner wall with OSB', house: 'OSE wiki', status: 'OSB side to confirm on a build',
    members: [...w16.members, M('osb', 'cover', 'OSB', '1/2 OSB', [-5.5, -.5, 22], [47.25, .5, 96])]};
}

// Add a row of blocks between the full-height studs, on the front or back face.
export function withBlocks(assembly, height, face = 'front') {
  const depth = Math.max(...assembly.members.filter(m => m.role !== 'cover' && m.role !== 'sheet').map(m => m.at[1] + m.size[1])), y = face === 'front' ? 0 : depth - 1.5;
  const standing = assembly.members.filter(m => m.size[2] > m.size[0] && m.at[2] <= height && m.at[2] + m.size[2] >= height + 3.5 && m.at[1] <= y + .01 && m.at[1] + m.size[1] >= y + 1.49 && m.role !== 'cover' && m.role !== 'sheet').sort((a, b) => a.at[0] - b.at[0]);
  const plates = assembly.members.filter(m => m.role === 'bottom_plate' || m.role === 'sill'), added = [], stamp = assembly.members.length;
  standing.slice(1).forEach((s, i) => {
    const from = standing[i].at[0] + standing[i].size[0], room = s.at[0] - from, mid = from + room / 2;
    // no blocks across a door opening
    if (room > 1 && plates.some(p => p.at[0] < mid && mid < p.at[0] + p.size[0] && p.at[2] < height)) added.push(M(`added-${stamp}-${i + 1}`, 'block', 'Block', '2x4', [from, y, height], [room, 1.5, 3.5]));
  });
  const clash = added.some(a => assembly.members.some(m => m.role !== 'cover' && m.role !== 'sheet' && [0, 1, 2].every(i => a.at[i] < m.at[i] + m.size[i] - .01 && m.at[i] < a.at[i] + a.size[i] - .01)));
  return clash || !added.length ? null : {...assembly, members: [...assembly.members, ...added]};
}
