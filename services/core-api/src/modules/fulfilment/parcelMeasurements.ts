export function packedMeasurements(weight: string | number | null, dimensions: string | null) {
  const kg = Number(weight);
  const match = /^\s*(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(?:cm)?\s*$/i.exec(dimensions ?? '');
  const sides = match?.slice(1).map(Number);
  return {
    weightKg: Number.isFinite(kg) && kg > 0 ? kg : null,
    dimensionsCm: sides?.every(side => Number.isFinite(side) && side > 0) ? sides : null,
  };
}
