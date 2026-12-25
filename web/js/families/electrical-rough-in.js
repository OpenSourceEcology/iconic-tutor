// Electrical boxes. The house model holds only eight, all by the stairs and the second floor hallway, so no layout is drawn.
export const KEY = 'electrical-rough-in';
export const MODULES = {};
export const HELD = {
  'ICHL-099': {name: 'Electrical Box Layout', questions: [
    {ask: 'Is there a drawing that shows every outlet, switch and light box in this house, and where is it? The house model has only two outlet boxes and six light fixtures, all by the stairs and the second floor hallway. For each box we need the wall or ceiling, height, distance from a corner, box size and circuit.', why: 'Boxes and wires go in before the walls and ceilings are closed.'},
    {ask: 'Do the wall boxes in this house go on the studs as new work boxes before the interior boards go up, or into holes cut in the boards as old work boxes? The Build 7 notes prefer new work; the Electrical Design Guide says to use old work if the inspector allows.', why: 'It decides which boxes to buy and when they go in.', options: ['New work boxes, on the studs', 'Old work boxes, in the boards']},
  ]},
};
