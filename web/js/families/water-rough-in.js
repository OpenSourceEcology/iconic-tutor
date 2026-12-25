// The water line at the foundation. It is not in the house model and OSE gives no place for it.
export const KEY = 'water-rough-in';
export const MODULES = {};

export const HELD = {
  'ICHL-107': {name: 'Foundation Water Rough In', questions: [
    {ask: 'Where does the water line enter Seed Eco-Home 4, and is there a drawing that shows it? It must give the place measured from the concrete edge or house corner, and the depth.', why: 'A line under or through the slab must be in place before the pour.', options: ['Up through the slab (say where)', 'Through a wall (say where)']},
    {ask: 'What goes in for the water line before the slab is poured on Seed Eco-Home 4: the pipe itself or a sleeve, of what material and size, and how is the end capped?', why: 'The materials list has SDR 250 or 200 PSI water line and 1″ fittings, but no step for the pour.'},
  ]},
};
