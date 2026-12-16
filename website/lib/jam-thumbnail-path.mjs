// The opaque reference selects an accepted entry. It grants no image access.
export const jamThumbnailPath = ref => `/api/jams/thumbnail?${new URLSearchParams({ref})}`;
