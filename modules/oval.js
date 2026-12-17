function ovalSolid(lowerRadii, upperRadii, lowerZ, upperZ) {
  return ellipse(lowerRadii[0], lowerRadii[1], 160)
    .extrude(upperZ - lowerZ, {
      scaleTop: [upperRadii[0] / lowerRadii[0], upperRadii[1] / lowerRadii[1]],
    })
    .translate(0, 0, lowerZ);
}

return { ovalSolid };
