export const getMediaKey = (item) => `${item.media_type || 'movie'}-${item.id}`;
