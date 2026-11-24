/** Your own post (R1.18): small rules, kept apart from the hooks so they test without a browser. */

/** "<user>/<post>/<file>" inside the community-images bucket, from a photo's public URL. */
export function postImagePath(publicUrl: string): string | null {
  const m = publicUrl.match(/\/storage\/v1\/object\/public\/community-images\/([^?#]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

/** "· edited" once a post was changed a minute or more after it went up. */
export const wasEdited = (createdAt: string, updatedAt?: string | null) =>
  !!updatedAt && new Date(updatedAt).getTime() - new Date(createdAt).getTime() > 60_000;
