export function constrain(place, x, z) {
  if (place === 1)
    return [
      Math.max(-4.15, Math.min(4.15, x)),
      Math.max(-15.9, Math.min(3.5, z)),
    ];
  return [
    Math.max(-40, Math.min(40, x)),
    Math.max(-40, Math.min(40, z)),
  ];
}
