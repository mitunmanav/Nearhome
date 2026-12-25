/** The drawing screen for one story. */
export const drawAddress = (storyId: string) => `/kid/stories/${storyId}/draw`;

export type PictureKind = "webp" | "jpg";

/** Where a picture lives. The database accepts exactly this form and nothing else. */
export const drawingPath = (familyId: string, storyId: string, drawingId: string, kind: PictureKind) =>
  `${familyId}/stories/${storyId}/drawing-${drawingId}.${kind}`;
