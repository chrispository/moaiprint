const reservoirModule = require('./modules/reservoir.forge.js');
const basketModule = require('./modules/basket.forge.js');
const rimMountModule = require('./modules/rim-mount.forge.js');

const mmPerInch = 25.4;
const rimLength = mmPerInch * Param.number('Rim length', 8.25, {
  min: 8, max: 9, step: 0.01, unit: 'in',
});
// Size the body from the statue opening: this is the outside length (front to back, the long
// axis) of the wall just under the rim. Its side-to-side size follows from the body reduction.
const bodyLength = mmPerInch * Param.number('Body length under rim', 6, {
  min: 5, max: 7, step: 0.05, unit: 'in',
});
const depth = mmPerInch * Param.number('Reservoir shell depth', 6, {
  min: 3.75, max: 7, step: 0.05, unit: 'in',
});
// The rim's oval and the body's oval are set separately: 0% makes the body round.
const rimWidthRatio = 1 - Param.number('Rim side-to-side reduction', 10, {
  min: 0, max: 15, step: 1, unit: '%',
}) / 100;
const bodyWidthRatio = 1 - Param.number('Body side-to-side reduction', 0, {
  min: 0, max: 15, step: 1, unit: '%',
}) / 100;
const useWick = Param.bool('Install wick', true);
const printPart = require.main === module
  ? Param.choice('Show part', 'Assembled', ['Assembled', 'Reservoir', 'Reservoir floor cap', 'Planting basket', 'Basket floor cap', 'Glue-on parts', 'Rim light mount', 'Basket pull', 'Reservoir upside down', 'Basket upside down', 'Fit test ring'])
  : 'Assembled';

const rimRadii = [rimLength * rimWidthRatio / 2, rimLength / 2];
const { wallThickness, wallDraft, rimThickness, rimBevelWidth } = reservoirModule;
const mouthLengthRadius = bodyLength / 2 - wallThickness + rimThickness * wallDraft;
const mouthHalfWidth = mouthLengthRadius * bodyWidthRatio;
const mouthRadii = [mouthHalfWidth, mouthLengthRadius];
// Flat rim left on the top face beside the basket deck, across X.
const rimOverhang = rimRadii[0] - rimBevelWidth - basketModule.deckOverlap - mouthHalfWidth;
const frontBasketEdge = mouthRadii[1] + basketModule.deckOverlap;
const frontBevelEdge = rimRadii[1] - reservoirModule.rimBevelWidth;
const waterDepth = 23;
const airGap = 8;
const tank = reservoirModule.buildReservoir({
  rimRadii, mouthRadii, depth, waterDepth,
});
const rimMount = rimMountModule.buildRimMount({
  deckRadii: mouthRadii.map(radius => radius + basketModule.deckOverlap),
  rimRadii, rimBevelWidth: reservoirModule.rimBevelWidth,
});
const reservoirShell = tank.reservoir.withConnectors({
  rimMount: connector.female('rim mount glue face', {
    origin: [0, rimMount.padCenterY, tank.top], axis: [0, 0, 1], up: [0, 1, 0],
  }),
});
const basketBottom = tank.waterline + airGap;
const plantingBasket = basketModule.buildBasket({
  mouthRadii, reservoirDraft: tank.wallDraft, floorToSeat: tank.top - basketBottom,
});
const attachments = [
  { name: 'Left basket pull', shape: plantingBasket.leftBasketPull, seat: 'leftPull' },
  { name: 'Right basket pull', shape: plantingBasket.basketPull, seat: 'rightPull' },
];
const build = assembly('Self-watering Moai planter')
  .addPart('Reservoir', reservoirShell, { metadata: { material: 'PETG', process: 'FDM' } })
  .addPart('Reservoir floor cap', tank.floorCap, { metadata: { material: 'PETG', process: 'FDM' } })
  .match('Reservoir floor cap', 'Reservoir', { shell: 'floorCap' })
  .addPart('Rim light mount', rimMount.mount, { metadata: { material: 'PETG', process: 'FDM' } })
  .match('Rim light mount', 'Reservoir', { glue: 'rimMount' })
  .addPart('Planting basket', plantingBasket.basket, { metadata: { material: 'PETG', process: 'FDM' } })
  .match('Planting basket', 'Reservoir', { seat: 'basketSeat' })
  .addPart('Basket floor cap', plantingBasket.floorCap, { metadata: { material: 'PETG', process: 'FDM' } })
  .match('Basket floor cap', 'Planting basket', { basket: 'floorCap' });

for (const attachment of attachments) {
  build.addPart(attachment.name, attachment.shape, { metadata: { material: 'PETG', process: 'FDM' } })
    .match(attachment.name, 'Planting basket', { glue: attachment.seat });
}

if (useWick) {
  const wickDrop = basketBottom - tank.floor - 0.4;
  const wickRoute = Route3D.fromPolyline([
    [0, 0, -wickDrop], [0, 0, 6.5], [13, -2, 6.5], [27, -10, 6.5],
  ], { cornerRadius: 3.5 });
  const wick = sweep(circle2d(2, 32), wickRoute)
    .color('#9a6b45').withConnectors({
      passThrough: connector.male('wick hole', {
        origin: [0, 0, 0], axis: [0, 0, 1], up: [0, 1, 0],
      }),
    });
  verify.equal('Wick cut length', wickRoute.length, 65, 1);
  build.addPart('Wick', wick, { metadata: { material: 'Braided polyester wicking cord' } })
    .match('Wick', 'Planting basket', { passThrough: 'wickHole' });
}

verify.boundingBoxSize('Reservoir keeps the statue footprint', union(tank.reservoir, tank.floorCap),
  [2 * rimRadii[0], 2 * rimRadii[1], tank.top], 0.05);
verify.greaterThan('Basket is no wider than it is long',
  plantingBasket.basketTopRadii[1] + 0.01, plantingBasket.basketTopRadii[0]);
verify.equal('Air gap above full waterline', basketBottom - tank.waterline, 8, 0.05);
verify.greaterThan('Usable reservoir capacity in mL', tank.capacityMl, 100);
const underRim = tank.reservoir.intersect(
  box(400, 400, 1).translate(0, 0, tank.top - reservoirModule.rimThickness - 1.5));
verify.greaterThan('Ledge under the rim at its narrowest point', rimRadii[0] - underRim.boundingBox().max[0], 14.5);
verify.equal('Body length just under the rim', underRim.boundingBox().max[1] * 2, bodyLength, 0.5);
const pose = build.solve();
const placedBasket = pose.getPart('Planting basket');
const placedCap = pose.getPart('Reservoir floor cap');
const placedBasketCap = pose.getPart('Basket floor cap');
const placedRimMount = pose.getPart('Rim light mount');
verify.clearanceBetween('Rim light mount meets the rim glue face', tank.reservoir, placedRimMount, -0.01, 0.05);
verify.minClearance('Rim light mount clears the basket', placedBasket, placedRimMount, 1);
verify.clearanceBetween('Basket floor cap seats against the basket', placedBasket, placedBasketCap, -0.01, 0.05);verify.clearanceBetween('Floor cap seats against the shell', tank.reservoir, placedCap, -0.01, 0.05);
// Probe a 6 mm cord through the rear wick channel at its top and bottom, and above the opening.
const channelCenterAt = z => plantingBasket.channelFrontAt(z) + 5.5;
const channelProbe = (z, height) => cylinder(height, 3, 3, 32)
  .translate(0, channelCenterAt(z), basketBottom + z);
const channelBottomProbe = channelProbe(plantingBasket.floor + 1, 10);
const channelTopProbe = channelProbe(plantingBasket.deckTop - 15, 12);
const fillPath = cylinder(20, 3, 3, 32)
  .translate(0, channelCenterAt(plantingBasket.deckTop), tank.top + 1);
verify.clearanceBetween('Basket sits on the rim', tank.reservoir, placedBasket, -0.01, 0.05);
verify.equal('Flat rim overhang per side across X',
  tank.reservoir.boundingBox().max[0] - reservoirModule.rimBevelWidth - placedBasket.boundingBox().max[0],
  rimOverhang, 0.05);
verify.equal('Flat rim overhang at the front',
  placedBasket.boundingBox().min[1] - tank.reservoir.boundingBox().min[1] - reservoirModule.rimBevelWidth,
  frontBevelEdge - frontBasketEdge, 0.05);
for (const [label, probe] of [['bottom', channelBottomProbe], ['top', channelTopProbe]]) {
  verify.minClearance(`Wick channel ${label} clears basket`, probe, placedBasket, 1);
  verify.minClearance(`Wick channel ${label} clears reservoir`, probe, tank.reservoir, 1);
}
verify.equal('Basket floor installed above full water', placedBasketCap.boundingBox().min[2], basketBottom, 0.05);
verify.minClearance('Channel opening clears rim light mount', fillPath, placedRimMount, 1);
for (const attachment of attachments) {
  const placedPart = pose.getPart(attachment.name);
  verify.clearanceBetween(`${attachment.name} meets basket glue face`, placedBasket, placedPart, -0.01, 0.05);
}
if (useWick) {
  const placedWick = pose.getPart('Wick');
  verify.minClearance('Wick clears the basket floor hole', placedBasketCap, placedWick, 0.3);
  verify.clearanceBetween('Wick tail reaches the reservoir floor', placedCap, placedWick, 0.2, 0.7);
}

bom(1, 'Reservoir', { material: 'PETG', process: 'FDM', notes: 'Glue floor cap on, then leak test.' });
bom(1, 'Reservoir floor cap', { material: 'PETG', process: 'FDM' });
bom(1, 'Planting basket', { material: 'PETG', process: 'FDM' });
bom(1, 'Basket floor cap', { material: 'PETG', process: 'FDM' });
bom(1, 'Rim light mount', { material: 'PETG', process: 'FDM' });
bom(2, 'Basket pull', { material: 'PETG', process: 'FDM' });
bom(useWick ? 1 : 0, 'Braided polyester wicking cord', { diameter: 4, length: 65 });

const bevelStart = tank.top - reservoirModule.rimBevelWidth;
dim([0, -rimRadii[1], bevelStart], [0, rimRadii[1], bevelStart],
  { label: 'Rim length', offset: 16, component: 'Reservoir' });
dim([mouthHalfWidth + basketModule.deckOverlap, 0, tank.top],
  [rimRadii[0] - reservoirModule.rimBevelWidth, 0, tank.top],
  { label: 'Rim overhang', offset: -13, component: 'Reservoir' });
dim([0, -frontBasketEdge, tank.top], [0, -frontBevelEdge, tank.top],
  { label: 'Front rim overhang', offset: 13, component: 'Reservoir' });
dim([0, 0, tank.floor], [0, 0, tank.waterline],
  { label: 'Max water depth', offset: 16, component: 'Reservoir' });
scene({
  views: {
    'Planting basket': { camera: { position: 'top-front-right' } },
    'Fill port': { camera: { position: 'top-back-right' } },
  },
});

if (printPart === 'Reservoir') return tank.reservoir;
if (printPart === 'Reservoir floor cap') return tank.floorCap.placeReference('bottom', [0, 0, 0]);
if (printPart === 'Planting basket') return plantingBasket.basket;
if (printPart === 'Basket floor cap') return plantingBasket.floorCap.placeReference('bottom', [0, 0, 0]);
if (printPart === 'Glue-on parts') {
  const positions = [[-15, 0, 0], [15, 0, 0]];
  return attachments.map(({ name, shape }, index) => ({
    name,
    shape: shape.placeReference('bottom', positions[index]),
  }));
}
if (printPart === 'Rim light mount') return rimMount.mount.placeReference('bottom', [0, 0, 0]);
if (printPart === 'Basket pull') return plantingBasket.basketPull;
if (printPart === 'Reservoir upside down') return tank.reservoir.rotateX(180).placeReference('bottom', [0, 0, 0]);
// The lip plus 1.3 in of wall, printed rim down, for a fit test in the statue opening.
if (printPart === 'Fit test ring') {
  return tank.reservoir.rotateX(180).placeReference('bottom', [0, 0, 0])
    .intersect(box(400, 400, rimThickness + 1.3 * mmPerInch));
}
if (printPart === 'Basket upside down') return plantingBasket.basket.rotateX(180).placeReference('bottom', [0, 0, 0]);
return build;
