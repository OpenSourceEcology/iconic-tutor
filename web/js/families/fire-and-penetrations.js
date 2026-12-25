// Holes through the house, and the garage fire separation. The garage gypsum board is drawn by ICHL-294.
export const KEY = 'fire-and-penetrations';
export const MODULES = {};

export const HELD = {
  'ICHL-029': {name: 'Penetrations', questions: [
    {ask: 'Is there a drawing that shows every hole to mark on both floors of Seed Eco-Home 4, and where? It must give each hole in floors, walls, top plates and ceilings: its size and its distance from two edges. The Bulk Penetration Phase List names the holes but places only a few.', why: 'A hole in the wrong place can cut framing or miss the pipe or wire.'},
    {ask: 'Where on the outside walls is each hole through the siding, by wall, height and distance from a corner? The house model shows none.', why: 'Boxes and blocking go in at framing, before the siding.'},
  ]},
  'ICHL-296': {name: 'Fire Protection', questions: [
    {ask: 'Is Fire Protection (ICHL-296) the same job as Garage Drywall Firewall (ICHL-294), the gypsum board on the garage side of the house wall? If not, what else does it cover?', why: 'Both are listed for the same gypsum board.', options: ['Same job', 'No (say what else)']},
  ]},
};
