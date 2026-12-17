const { ovalSolid } = require('./oval.js');
const deckOverlap = 2.8;

// The floor prints as a separate cap so the basket prints upside down with no bridging.
// The cap's plug fits inside the basket, and its two tabs drop into notches at the ends of the X axis.
const capFit = {
  clearance: 0.2,
  plugHeight: 4,
  plugWall: 1.6,
  tabWidth: 6,
  tabReach: 1.0,
};

function buildBasket({ mouthRadii, reservoirDraft, floorToSeat }) {
  const wall = 2.6;
  const floor = 3;
  const deckThickness = 3;
  const deckTop = floorToSeat + deckThickness;
  const basketTopRadii = mouthRadii.map(radius => radius - 1.1);
  const outsideAt = z => basketTopRadii.map(radius => radius - (floorToSeat - z) * reservoirDraft);
  const insideAt = z => outsideAt(z).map(radius => radius - wall);
  const deckRadii = mouthRadii.map(radius => radius + deckOverlap);
  // A small rear channel lets a wick cord run from the reservoir floor up into the soil.
  // Its front wall follows the reservoir's draft, so the gap stays the same all the way down.
  const channelHalfWidth = 7;
  const channelClear = 11;
  const channelRadius = 4;
  const channelWall = wall;
  const channelFrontAt = z => mouthRadii[1] - channelClear - (floorToSeat - z) * reservoirDraft;
  const channelBack = mouthRadii[1] + 15;
  const bowl = ovalSolid(outsideAt(floor), outsideAt(floorToSeat + 0.5), floor, floorToSeat + 0.5);
  const deck = ovalSolid(deckRadii, deckRadii, floorToSeat, deckTop);
  const cavity = ovalSolid(insideAt(floor - 0.5), insideAt(deckTop + 0.5), floor - 0.5, deckTop + 0.5);

  // Lofted between two copies of the same rounded slot, shifted with the draft.
  function rearNotch(offset, bottom = -1, top = deckTop + 1) {
    const length = channelBack - channelFrontAt(top) + 2 * offset;
    const slot = roundedRect(2 * (channelHalfWidth + offset), length, channelRadius + offset);
    const centerAt = z => channelFrontAt(z) - offset + length / 2;
    return loft([slot.translate(0, centerAt(bottom)), slot.translate(0, centerAt(top))],
      [bottom, top]);
  }

  const gripX = mouthRadii[0] - 0.3;
  const gripScale = mouthRadii[1] / mouthRadii[0];
  const gripOuter = ellipse(gripX + 2, (gripX + 2) * gripScale, 160);
  const gripInner = ellipse(gripX - 2, (gripX - 2) * gripScale, 160);
  const gripWindow = roundedRect(9, 21, 2).translate(gripX, 0);
  const pullShape = gripOuter.subtract(gripInner).intersect(gripWindow)
    .translate(-gripX, 0).extrude(7.5).color('#acb398');
  const pullConnector = {
    glue: connector.male('basket pull glue face', {
      origin: [0, 0, 0], axis: [0, 0, -1], up: [0, 1, 0],
    }),
  };
  const basketPull = pullShape.withConnectors(pullConnector);
  const leftBasketPull = pullShape.mirrorThrough([0, 0, 0], [1, 0, 0]).withConnectors(pullConnector);

  const { clearance, plugHeight, plugWall, tabWidth, tabReach } = capFit;
  const plugTop = floor + plugHeight;
  const innerX = insideAt(floor)[0];
  const sideBox = (halfWidth, xFrom, xTo, zFrom, zTo) =>
    box(xTo - xFrom, 2 * halfWidth, zTo - zFrom).translate((xFrom + xTo) / 2, 0, zFrom);
  const atBothSides = shape => [shape, shape.rotateZ(180)];
  // Notches go partway into the wall from inside, at both ends of the X axis.
  const capNotches = atBothSides(sideBox(tabWidth / 2 + clearance,
    innerX - 1, innerX + tabReach + clearance, floor - 0.1, plugTop + clearance));

  const notchedBowl = difference(union(bowl, deck), rearNotch(0));
  const plantingSpace = difference(cavity, rearNotch(channelWall));

  // The plug ring follows the planting space, including the wall around the rear recess.
  const plugBand = (inset, bottom, top) => difference(
    ovalSolid(insideAt(bottom).map(radius => radius - inset),
      insideAt(top).map(radius => radius - inset), bottom, top),
    rearNotch(channelWall + inset, bottom - 0.1, top + 0.1),
  );
  const plug = difference(plugBand(clearance, floor, plugTop),
    plugBand(clearance + plugWall, floor - 0.1, plugTop + 0.1));
  const capTabs = atBothSides(sideBox(tabWidth / 2,
    innerX - clearance - plugWall / 2, innerX + tabReach, floor, plugTop));
  const floorPlate = difference(ovalSolid(outsideAt(0), outsideAt(floor), 0, floor), rearNotch(0));

  const cutters = [];
  const drain = cylinder(floor + 1, 1.7, 1.7, 32).translate(0, 0, -0.5);
  const rearDrainRow = Math.min(19, channelFrontAt(floor) - channelWall - 2.7);
  for (const x of [-24, 0, 24]) {
    for (const y of [-19, 0, rearDrainRow]) {
      if (x !== 0 || y !== 0) cutters.push(drain.translate(x, y, 0));
    }
  }
  cutters.push(cylinder(floor + 1, 2.8, 2.8, 48).translate(0, 0, -0.5));

  // The planter sits tilted back, so water pools at the rear around the wick notch.
  // Open a drain slot hugging the inside of the plug ring there, broken by short ribs
  // so the cap stays stiff and holds the potting mix.
  const drainSlot = 4;
  const slotSpan = 55; // degrees either side of the rear
  const ribWidth = 2.4;
  const slotInset = clearance + plugWall;
  const plugInnerAt = inset => difference(
    ovalSolid(insideAt(floor).map(radius => radius - inset),
      insideAt(floor).map(radius => radius - inset), -0.5, floor + 0.5),
    rearNotch(channelWall + inset, -0.6, floor + 0.6),
  );
  const reach = 2 * outsideAt(floor)[1];
  const wedgePoints = [[0, 0]];
  for (let a = -slotSpan; a <= slotSpan; a += 5) {
    const t = a * Math.PI / 180;
    wedgePoints.push([reach * Math.sin(t), reach * Math.cos(t)]);
  }
  const rearWedge = polygon(wedgePoints).extrude(floor + 2).translate(0, 0, -1);
  const ribs = [];
  for (const a of [-42, -22, 22, 42]) {
    ribs.push(box(ribWidth, reach, floor + 2).translate(0, reach / 2, -1).rotateZ(a));
  }
  const rearDrain = difference(
    intersection(difference(plugInnerAt(slotInset), plugInnerAt(slotInset + drainSlot)), rearWedge),
    ...ribs,
  );
  cutters.push(rearDrain);

  const floorCap = difference(union(floorPlate, plug, ...capTabs), cutters).color('#acb398')
    .withConnectors({
      basket: connector.male('basket floor cap', {
        origin: [0, 0, floor], axis: [0, 0, 1], up: [0, 1, 0],
      }),
    });

  const basket = difference(notchedBowl, plantingSpace, ...capNotches).color('#acb398')
    .withConnectors({
      floorCap: connector.female('basket floor cap', {
        origin: [0, 0, floor], axis: [0, 0, -1], up: [0, 1, 0],
      }),
      seat: connector.male('basket seat', {
        origin: [0, 0, floorToSeat], axis: [0, 0, -1], up: [0, 1, 0],
      }),
      leftPull: connector.female('basket pull glue face', {
        origin: [-gripX, 0, deckTop], axis: [0, 0, 1], up: [0, 1, 0],
      }),
      rightPull: connector.female('basket pull glue face', {
        origin: [gripX, 0, deckTop], axis: [0, 0, 1], up: [0, 1, 0],
      }),
      wickHole: connector.female('wick hole', {
        origin: [0, 0, 0], axis: [0, 0, -1], up: [0, 1, 0],
      }),
    });
  return {
    basket, floorCap, basketPull, leftBasketPull, basketTopRadii,
    channelFrontAt, channelHalfWidth, floor, deckTop,
  };
}

if (require.main === module) {
  const built = buildBasket({
    mouthRadii: [62.1035, 69.00388889], reservoirDraft: 0.12,
    floorToSeat: 70.6,
  });
  return [
    { name: 'Planting basket', shape: built.basket },
    { name: 'Basket floor cap', shape: built.floorCap },
  ];
}

return { buildBasket, deckOverlap };
