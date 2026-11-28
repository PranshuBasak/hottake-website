export const SOCIAL_IMAGE_SIZE = { width: 1200, height: 630 };
export const SITE_SOCIAL_IMAGE = {
  url: "/social/hottake.jpg",
  alt: "HotTake: party games where every phone is a controller",
  ...SOCIAL_IMAGE_SIZE,
};

export function gameSocialImage(id: string, name: string) {
  return { url: `/social/games/${id}.jpg`, alt: `${name} · HotTake`, ...SOCIAL_IMAGE_SIZE };
}
