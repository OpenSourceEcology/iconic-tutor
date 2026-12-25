// Second floor finish flooring. The house model draws it as flat areas of floor, not as single planks.
export const KEY = 'flooring';

const MODEL = '2st - flooring - ', PLANK = 0.25;
const PRODUCT = 'Which plank goes on the second floor (the materials list has MSI 7x48″ Payton Spring Birch vinyl; another list has EZ Plank laminate), and what goes under it on the subfloor?';
const GAP = 'On the second floor, how much expansion gap is left between the plank and the walls, tub and door frames, and how far apart must end joints in neighboring rows be?';
const EDGE = 'At the top of the stairs on the second floor, what holds down the 2″ T-molding drawn along the plank edge, and do the bedroom and bathroom doorways get one too?';

const p = (label, value, min, max) => ({label, value, min, max, source: {model: MODEL}});

export const MODULES = {
  'ICHL-064': {
    name: 'Vinyl Flooring Installation', sheet: 'layout', house: {objects: MODEL, origin: [0, 0, 122.625]},
    parameters: {
      length: p('House length', 528, 516, 552),
      width: p('House width', 192, 189, 198),
      edge: p('Outside face of the house to the floor edge', 6.375, 6, 6.75),
      wall: p('Inside wall, floor edge to floor edge', 4.75, 4.5, 5),
      bath_door_wall: p('Left end of house to the left face of the bathroom door wall', 128.375, 125, 131),
      bedroom_wall: p('Left end of house to the wall between the left and front bedrooms', 176.375, 175, 180),
      hall_wall: p('Front of house to the bedroom side of the hallway wall', 95.625, 93, 97),
      stair_left: p('Left end of house to the stair opening', 192, 191, 195),
      stair_front: p('Front of house to the wall in front of the stair', 139.625, 138, 141),
      right_wall: p('Left end of house to the right bedroom floor', 376.125, 364, 384),
      door: p('Door opening floor width', 34, 30, 36),
    },
    build({length, width, edge, wall, bath_door_wall, bedroom_wall, hall_wall, stair_left, stair_front, right_wall, door}) {
      const back = width - edge, bathBack = width - 5.875, hall = bath_door_wall + wall, corridor = hall_wall + wall, landing = stair_front + wall, front = bedroom_wall + wall;
      const members = [];
      const area = (id, role, name, x0, y0, x1, y1) => members.push({id, role, roleName: 'plank floor', name, stock: 'vinyl plank', area: true, at: [x0, y0, 0], size: [x1 - x0, y1 - y0, PLANK]});
      area('left-bed', 'floor', 'Left bedroom', edge, edge, bath_door_wall, 111.875);
      area('left-bed-side', 'floor', 'Left bedroom, by door', bath_door_wall, edge, bedroom_wall, hall_wall);
      area('front-bed', 'floor', 'Front bedroom', front, edge, right_wall - wall, hall_wall);
      area('right-bed', 'floor', 'Right bedroom', right_wall, edge, length - edge, back);
      area('right-bed-back', 'floor', 'Right bedroom, back part', stair_left + 123.625, stair_front + 5.25, right_wall, back);
      area('bath', 'floor', 'Bathroom', 37.375, 124.625, bath_door_wall, bathBack);
      area('bath-strip', 'floor', 'Bathroom strip', 35.875, 126.125, 37.375, bathBack);
      area('hall-landing', 'floor', 'Hallway, back', hall, landing, stair_left - 0.5, bathBack);
      area('hall-left', 'floor', 'Hallway, left', hall, corridor, stair_left - 2.25, landing);
      area('hall-right', 'floor', 'Hallway, right', stair_left - 2.25, corridor, right_wall - 4.25, stair_front);
      area('door-bath', 'floor', 'Bathroom doorway', bath_door_wall, back - 2.25 - (door + 0.125), hall, back - 2.25);
      area('door-left', 'floor', 'Left bedroom doorway', bedroom_wall - 3.125 - door, hall_wall, bedroom_wall - 3.125, corridor);
      area('door-front', 'floor', 'Front bedroom doorway', front + 5.25, hall_wall, front + 5.25 + door, corridor);
      area('door-right', 'floor', 'Right bedroom doorway', right_wall - 4.25, stair_front - 2.625 - door, right_wall, stair_front - 2.625);
      const t = stair_left - 1.25, z = PLANK;
      members.push({id: 't-molding', role: 'molding', roleName: 'T-molding', name: 'T-molding', stock: 'T-molding', along: 'y', from: landing, thickness: width - 6.625 - landing,
        outline: [[t, z], [t + 0.75, z], [t + 0.75, 0], [t + 1.25, 0], [t + 1.25, z], [t + 2, z], [t + 2, z + 0.375], [t, z + 0.375]]});
      return {
        members,
        views: [
          {view: 'top', title: 'SECOND FLOOR. FRONT OF HOUSE AT THE BOTTOM. EACH RECTANGLE IS FLOOR TO COVER', dims: [
            {axis: 'x', at: [0, edge, bath_door_wall, bedroom_wall, front, right_wall - wall, right_wall, length - edge, length], side: 'below', group: false},
            {axis: 'x', at: [0, 37.375, hall, stair_left - 2.25, right_wall, length], side: 'above', group: false},
            {axis: 'y', at: [0, edge, hall_wall, corridor, stair_front, landing, back, width], side: 'left', group: false},
            {axis: 'y', at: [0, edge, 111.875, 124.625, bathBack, width], side: 'right', group: false}]},
        ],
        joints: [],
        steps: [
          {text: 'Lay the planks perpendicular to the front door.', quote: 'q-4713907c'},
          {text: 'First establish the starting row and fix it securely: predrill and screw down at the hidden edge.', quote: 'q-2b2c243c'},
          {text: 'Then attach one full row at a time, not piece by piece.', quote: 'q-2b2c243c'},
          {text: 'Do not mark flooring for two bedroom doors at the same time.', quote: 'q-eb93f433'},
          {text: 'Check that the last strip of the hallway is not a sliver.', quote: 'q-ce1cbef3'},
          {text: 'At the tub, take off the edge of the vinyl with a shear to give more expansion room.', quote: 'q-2c8f6a67'},
          {text: 'Where a lip has to be cut off, glue it if needed with Clear Gorilla Glue, not original Gorilla Glue or wood glue.', quote: 'q-a954f183'},
        ],
        notes: ['The rectangles are areas of floor, not boards. Cut the planks to fill them.'],
        questions: [
          {between: ['floor', 'floor'], ask: PRODUCT, why: 'It decides what to buy and how the planks join.'},
          {ask: GAP, why: 'Plank with no room to move buckles.'},
          {between: ['floor', 'molding'], ask: EDGE, why: 'A loose edge at the stair top is a trip hazard.'},
        ],
      };
    },
  },
};

export const HELD = {
  'ICHL-202': {name: 'Flooring', questions: [{ask: 'Are Flooring (module 202) and Vinyl Flooring Installation (module 64) one job, the second floor plank?', why: 'Both are listed for the same floor pieces.'}]},
};
