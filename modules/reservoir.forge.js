const { ovalSolid } = require('./oval.js');
// The lip is 3 mm thick; its top outer edge has a 45° chamfer at the same 24% ratio as before.
const rimThickness = 3;
const rimBevelWidth = 0.24 * rimThickness;
const wallThickness = 3.2;
const wallDraft = 0.12;

// The floor prints as a separate cap so the shell prints upside down with no bridging.
// The cap's plug fits inside the shell, and its two tabs drop into notches in the wall.
const capFit = {
  clearance: 0.2,
  plugHeight: 4,
  plugWall: 1.6,
  tabWidth: 6,
  tabReach: 1.4,
};

function buildReservoir({ rimRadii, mouthRadii, depth, waterDepth }) {
  const wall = wallThickness;
  const floor = 3.2;
  const top = floor + depth;
  const seat = top - rimThickness;
  const bevelStart = top - rimBevelWidth;
  const insideAt = z => mouthRadii.map(radius => radius - (top - z) * wallDraft);
  const outsideAt = z => insideAt(z).map(radius => radius + wall);

  const { clearance, plugHeight, plugWall, tabWidth, tabReach } = capFit;
  const plugTop = floor + plugHeight;
  const innerY = insideAt(floor)[1];
  const tabBox = (width, yFrom, yTo, zFrom, zTo) =>
    box(width, yTo - yFrom, zTo - zFrom).translate(0, (yFrom + yTo) / 2, zFrom);
  const atBothEnds = shape => [shape, shape.rotateZ(180)];

  // Notches go halfway into the wall from inside, at both ends of the long axis.
  const notches = atBothEnds(tabBox(tabWidth + 2 * clearance,
    innerY - 1, innerY + tabReach + clearance, floor - 0.1, plugTop + clearance));

  const vessel = ovalSolid(outsideAt(floor), outsideAt(seat + 0.5), floor, seat + 0.5);
  const rimBase = ovalSolid(rimRadii, rimRadii, seat, bevelStart);
  const rimBevel = ovalSolid(rimRadii, rimRadii.map(radius => radius - rimBevelWidth), bevelStart, top);
  const cavity = ovalSolid(insideAt(floor - 0.5), insideAt(top + 0.5), floor - 0.5, top + 0.5);
  const reservoir = difference(union(vessel, rimBase, rimBevel), cavity, ...notches)
    .color('#68715b')
    .withConnectors({
      basketSeat: connector.female('basket seat', {
        origin: [0, 0, top], axis: [0, 0, 1], up: [0, 1, 0],
      }),
      floorCap: connector.female('reservoir floor cap', {
        origin: [0, 0, floor], axis: [0, 0, -1], up: [0, 1, 0],
      }),
    });

  const plugOuterAt = z => insideAt(z).map(radius => radius - clearance);
  const plugInnerAt = z => plugOuterAt(z).map(radius => radius - plugWall);
  const plug = difference(
    ovalSolid(plugOuterAt(floor), plugOuterAt(plugTop), floor, plugTop),
    ovalSolid(plugInnerAt(floor - 0.1), plugInnerAt(plugTop + 0.1), floor - 0.1, plugTop + 0.1),
  );
  const tabs = atBothEnds(tabBox(tabWidth,
    innerY - clearance - plugWall / 2, innerY + tabReach, floor, plugTop));
  const floorCap = union(ovalSolid(outsideAt(0), outsideAt(floor), 0, floor), plug, ...tabs)
    .color('#68715b')
    .withConnectors({
      shell: connector.male('reservoir floor cap', {
        origin: [0, 0, floor], axis: [0, 0, 1], up: [0, 1, 0],
      }),
    });

  const waterline = floor + waterDepth;
  const waterSpace = ovalSolid(insideAt(floor), insideAt(waterline), floor, waterline);
  const plugVolume = difference(plug, ...tabs).volume();
  return {
    reservoir, floorCap, floor, top, waterline, wallDraft,
    capacityMl: (waterSpace.volume() - plugVolume) / 1000,
  };
}

if (require.main === module) {
  const tank = buildReservoir({
    rimRadii: [94.2975, 104.775], mouthRadii: [62.1035, 69.00388889], depth: 101.6,
    waterDepth: 23,
  });
  return [
    { name: 'Reservoir shell', shape: tank.reservoir },
    { name: 'Reservoir floor cap', shape: tank.floorCap },
  ];
}

return { buildReservoir, rimBevelWidth, rimThickness, wallThickness, wallDraft };
