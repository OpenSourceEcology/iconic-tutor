// Keep each native document intact so every editor uses its own validator.
export const PROJECT = 'iconic.builder/1';
export function snapshot(storage, portfolio) {
  const bench = JSON.parse(storage.getItem('iconic.bench'));
  const village = JSON.parse(storage.getItem('iconic-tutor-village-v1'));
  const homes = (village?.customHomes || []).filter(h => h.source?.entities);
  return {
    schema: PROJECT, portfolio,
    ...(bench?.part ? {bench:{part:bench.part, drawing:bench.drawing}} : {}),
    ...(village ? {village} : {}),
    homeId:homes.at(-1)?.id,
  };
}

export function describeProject(project) {
  const {bench, village} = project;
  const homes = (village?.customHomes || []).filter(h => h.source?.entities);
  const list = [bench?.part?.name, village?.name, ...homes.map(h => h.name)].filter(Boolean);
  return {homes, summary:list.join(' · ') || 'No saved models in this browser yet.'};
}

export function nextLesson(project) {
  const done = project.portfolio.records;
  if (!done.bench) return project.bench ? 'Rebuild your part from its drawing. Add any sizes the shop had to guess.' :
    'Open Part Bench and start with the side stud. Check its shape before drawing it.';
  if (!done.plain) return 'Try Wall Coach with a plain panel. Find your stud between the bottom and top plates.';
  if (!done.coach) return 'Try the window panel. Compare the interrupted studs with the continuous ones on your plain panel.';
  if (!done.cad) return 'In Design Home, try Fix Open Shell. Send the finished mission to Village to keep the house here.';
  if (!done.village) return 'In Village, check the campus goals. Connect the endpoints of your paths to the buildings they serve.';
  if (!done.reverse) return 'Return to Part Bench and reconstruct the angled brace from its model.';
  if (!done.scale) return 'Open My portfolio and try Resize a part. Predict the hole positions before checking.';
  if (!done.takeoff) return 'Open My portfolio and calculate a Framing takeoff for the two reference panels.';
  return 'Try a different season in Village. Save both scenarios and explain which resource runs short first.';
}
