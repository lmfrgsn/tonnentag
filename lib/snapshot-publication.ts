export type SnapshotPublicationStatus = {
  expectedAreas: number;
  coveredAreas: number;
  refreshedAreas: number;
  retainedAreas: number;
};

export function maximumRetainedAreas(expectedAreas: number): number {
  return Math.max(3, Math.floor(expectedAreas * 0.02));
}

export function canPublishSnapshot({
  expectedAreas,
  coveredAreas,
  refreshedAreas,
  retainedAreas,
}: SnapshotPublicationStatus): boolean {
  return (
    coveredAreas === expectedAreas &&
    refreshedAreas > 0 &&
    retainedAreas <= maximumRetainedAreas(expectedAreas)
  );
}
