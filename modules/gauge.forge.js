const foamRadius = 6.3;

function buildGauge({ dropFromGuide, waterDepth }) {
  const foamHeight = 18;
  const floorClearance = 0.7;
  const stemRadius = 1.5;
  const tipHeight = 2;
  const pinLength = 6;
  const pinRadius = 1.45;
  const rodBottom = -dropFromGuide + floorClearance + foamHeight;

  // The foam is purchased stock. Its modeled bore is the installed diameter.
  const floatBody = difference(
    cylinder(foamHeight, foamRadius, foamRadius, 64),
    cylinder(pinLength + 0.2, pinRadius, pinRadius, 40).translate(0, 0, foamHeight - pinLength),
  ).color('#e5e1d4').withConnectors({
    pin: connector.female('foam pin', {
      origin: [0, 0, foamHeight], axis: [0, 0, 1], up: [0, 1, 0],
    }),
  });

  const tipKnob = cylinder(tipHeight, 4.4, 4.4, 48);
  const stemBlank = cylinder(0.3 - rodBottom, stemRadius, stemRadius, 48).translate(0, 0, rodBottom);
  const foamPin = cylinder(pinLength + 0.3, pinRadius, pinRadius, 40)
    .translate(0, 0, rodBottom - pinLength);
  const blank = union(tipKnob, stemBlank, foamPin).trimByPlane([1, 0, 0], -1.2);

  // Use nominal material densities to locate the full mark. The finished float should be calibrated.
  const displacedMm3 = blank.volume() * 1.27 + floatBody.volume() * 0.10;
  const draft = displacedMm3 / (Math.PI * foamRadius ** 2);
  const fullTravel = waterDepth - floorClearance - draft;
  const markWidth = 0.9;
  const markBand = difference(cylinder(markWidth, 2.1, 2.1, 48),
    cylinder(markWidth + 0.2, 1.19, 1.19, 48).translate(0, 0, -0.1));
  const stem = blank.subtract(markBand.translate(0, 0, -fullTravel - markWidth / 2))
    .color('#e27d41').withConnectors({
      slide: connector('gauge slide', { origin: [0, 0, 0], axis: [0, 0, 1], up: [0, 1, 0] }),
      pin: connector.male('foam pin', {
        origin: [0, 0, rodBottom], axis: [0, 0, -1], up: [0, 1, 0],
      }),
    });

  return { stem, floatBody, fullTravel, floorClearance, foamHeight, draft };
}

if (require.main === module) {
  return buildGauge({ dropFromGuide: 106.6, waterDepth: 23 }).stem;
}

return { buildGauge, foamRadius };
