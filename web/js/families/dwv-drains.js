// Drains under the slab and in a framed floor. None of these pieces are in the house model, and OSE's sizes do not yet make one layout.
export const KEY = 'dwv-drains';
export const MODULES = {};

export const HELD = {
  'ICHL-003': {name: 'Foundation Plumbing', questions: [
    {ask: 'Is the “Foundation plumbing Rough-In File” in the SEH 4 Plumbing slides the current drawing of the drains under the slab? Are its distances (main drain 72-1/2″, water and drain box 54-1/2″) measured from the concrete edge or from the outside of the 2″ insulation?', why: 'Pipes cast in the slab cannot be moved, and the wall that hides the main drain is built around it.', options: ['Current, from the concrete edge', 'Current, from the insulation', 'No (say which drawing is)']},
    {ask: 'How far above the slab should the main drain stub under the first floor utility wall stick up? The SEH 4 Plumbing slides work it out as 5″; the Builder Crash Course slides say 1-1/2″.', options: ['5″', '1-1/2″', 'Another height (say)'], why: 'The first floor drain heights start from this stub.'},
  ]},
  'ICHL-134': {name: 'Framed Floor Plumbing Unit', questions: [
    {ask: 'Does Seed Eco-Home 4 use the Framed Floor Plumbing Unit anywhere? The openable floor with 2x6 support blocks under cut OSB panels is shown in the SH7 build.', why: 'It decides whether floor panels are cut out and joists drilled.', options: ['No, not this house', 'Yes (say where, and which drawing gives its size)']},
  ]},
  'ICHL-137': {name: 'First Floor Slab Foundation Rough In', questions: [
    {ask: 'Is First Floor Slab Foundation Rough In (ICHL-137) the same job as Foundation Plumbing (ICHL-003) and Foundation Water Rough In (ICHL-107)? If not, what else goes into the slab in this one?', why: 'Everything in the slab must be placed before the pour.'},
    {ask: 'Does the slab need a shower drain pit (boxed-out hole) for the first floor tub-shower, and is it the water and drain box in the plumbing plan, about 54-1/2″ from the foundation edge?', why: 'The hole must be set before the pour.'},
  ]},
};
