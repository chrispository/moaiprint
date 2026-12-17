// Glue-on mount for the back of the reservoir rim. A curved pad follows the flat rim ledge
// behind the basket deck, and a rounded upright tab carries the light clip.
const mmPerInch = 25.4;

function buildRimMount({ deckRadii, rimRadii, rimBevelWidth }) {
  const padThickness = 3;
  const padSpan = 4 * mmPerInch;
  const deckClearance = 1.5;
  const bevelMargin = 0.5;
  const tabWidth = 34; // about two-thirds of 2 in
  const tabHeight = 2 * mmPerInch;
  const tabThickness = 6;
  const tabCornerRadius = 12;

  // The pad stays between the basket deck and the rim bevel, so the basket still lifts out.
  const innerRadii = deckRadii.map(radius => radius + deckClearance);
  const outerRadii = rimRadii.map(radius => radius - rimBevelWidth - bevelMargin);
  const padCenterY = (innerRadii[1] + outerRadii[1]) / 2;
  // Corner rounding, the tab's base strip, and its root fillets shrink to fit a narrow ledge.
  const padDepth = outerRadii[1] - innerRadii[1];
  const padCornerRadius = Math.min(8, padDepth / 2 - 0.5);
  const stripHalfDepth = Math.min(10, padDepth / 2 - 0.5);
  const rootFillet = Math.min(5, stripHalfDepth - tabThickness / 2 - 0.5);
  const padOutline = ellipse(outerRadii[0], outerRadii[1], 240)
    .subtract(ellipse(innerRadii[0], innerRadii[1], 240))
    .intersect(rect(padSpan, outerRadii[1]).translate(0, outerRadii[1] / 2 + innerRadii[1] / 2))
    .offset(-padCornerRadius, 'Round').offset(padCornerRadius, 'Round')
    .translate(0, -padCenterY);
  const pad = padOutline.extrude(padThickness);

  // Side profile (Y-Z): the tab stands on a short strip of pad, with the root fillets drawn into
  // the same outline so the fillets blend into the tab and pad without tangent-only contact.
  const sideProfile = polygon([
    [-stripHalfDepth, 0], [stripHalfDepth, 0], [stripHalfDepth, padThickness],
    [tabThickness / 2, padThickness], [tabThickness / 2, tabHeight],
    [-tabThickness / 2, tabHeight], [-tabThickness / 2, padThickness],
    [-stripHalfDepth, padThickness],
  ]).filletCorner([tabThickness / 2, padThickness], rootFillet)
    .filletCorner([-tabThickness / 2, padThickness], rootFillet);
  const sideBody = sideProfile.extrude(tabWidth + 2)
    .rotateX(90).rotateZ(-90).translate((tabWidth + 2) / 2, 0, 0);
  // Front outline (X-Z): the tab's width with rounded top corners.
  const frontOutline = rect(tabWidth, tabHeight).translate(0, tabHeight / 2)
    .filletCorner([-tabWidth / 2, tabHeight], tabCornerRadius)
    .filletCorner([tabWidth / 2, tabHeight], tabCornerRadius);
  const frontBody = frontOutline.extrude(2 * stripHalfDepth + 2)
    .rotateX(90).translate(0, stripHalfDepth + 1, 0);
  const tab = intersection(sideBody, frontBody);

  const mount = union(pad, tab).color('#68715b')
    .withConnectors({
      glue: connector.male('rim mount glue face', {
        origin: [0, 0, 0], axis: [0, 0, -1], up: [0, 1, 0],
      }),
    });
  return { mount, padCenterY, padThickness, tabHeight };
}

if (require.main === module) {
  return buildRimMount({
    deckRadii: [64.9035, 71.80388889], rimRadii: [94.2975, 104.775], rimBevelWidth: 0.72,
  }).mount;
}

return { buildRimMount };
