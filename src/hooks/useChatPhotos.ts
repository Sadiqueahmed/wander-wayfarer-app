import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { resizePhoto } from "@/lib/images/resizePhoto";
import { chatPhotoPath } from "@/lib/messages";

/** Photo messages (R3.3): the private chat-photos bucket and signed links. */

export const CHAT_PHOTOS = "chat-photos";
/** Signed links last an hour; the cache refreshes them before that. */
const LINK_SECONDS = 60 * 60;

/**
 * Whether the database takes photo messages yet (direct_messages.image_path
 * exists). Until the R3.3 migration is applied the photo button stays hidden.
 */
export function usePhotosReady(enabled = true) {
  return useQuery({
    queryKey: ["chat-photos-ready"],
    enabled,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const { error } = await (supabase as any).from("direct_messages").select("image_path").limit(1);
      if (error && (error.code === "42703" || error.code === "PGRST204")) return false;
      if (error) throw error;
      return true;
    },
  });
}

/** A short-lived link to a chat photo; only the chat's people (or an admin, once reported) get one. */
export function useChatPhotoUrl(path: string | null | undefined) {
  return useQuery({
    queryKey: ["chat-photo-url", path],
    enabled: !!path,
    staleTime: (LINK_SECONDS - 10 * 60) * 1000,
    gcTime: LINK_SECONDS * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(CHAT_PHOTOS).createSignedUrl(path!, LINK_SECONDS);
      if (error) throw error;
      return data.signedUrl;
    },
  });
}

/** Shrinks the photo on the phone (longest side 1600 px, JPEG) and uploads it into the chat's folder. */
export async function uploadChatPhoto(conversationId: string, senderId: string, file: File): Promise<string> {
  const blob = await resizePhoto(file);
  const path = chatPhotoPath(conversationId, senderId, crypto.randomUUID());
  const { error } = await supabase.storage.from(CHAT_PHOTOS).upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw error;
  return path;
}

/** Removes a photo that was uploaded but whose message never saved. */
export async function removeChatPhoto(path: string) {
  await supabase.storage.from(CHAT_PHOTOS).remove([path]);
}
