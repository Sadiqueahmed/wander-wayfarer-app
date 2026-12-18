/**
 * "Download my data" (P8.4): a copy of everything Ridgeloom holds about you, as
 * one JSON file. It runs in the browser or app and reads only your own rows,
 * the same way the app does (row-level security decides what comes back).
 */
import { supabase } from "@/integrations/supabase/client";
import { isNative } from "@/lib/native/platform";

type Row = Record<string, unknown>;

export interface ExportSource {
  table: string;
  /** Columns that hold your user id; rows matching any of them are yours. */
  columns: string[];
  /** What this part is, in plain words (goes into the file's "about"). */
  label: string;
}

export const EXPORT_SOURCES: ExportSource[] = [
  { table: "profiles", columns: ["user_id"], label: "Your profile, interests and garage" },
  { table: "trips", columns: ["user_id"], label: "Trips you planned" },
  { table: "travel_windows", columns: ["user_id"], label: "When you said you're free to travel" },
  { table: "trip_diary_entries", columns: ["user_id"], label: "Trip diary entries" },
  { table: "trip_diary_photos", columns: ["user_id"], label: "Trip diary photos (file paths)" },
  { table: "trip_reviews", columns: ["user_id"], label: "Trip reviews you wrote" },
  { table: "trip_join_requests", columns: ["requester_id"], label: "Requests to join trips" },
  { table: "group_trips", columns: ["organizer_id"], label: "Group trips you organised" },
  { table: "group_trip_participants", columns: ["user_id"], label: "Group trips you joined" },
  { table: "ride_plans", columns: ["creator_id"], label: "Rides you planned" },
  { table: "ride_participants", columns: ["user_id"], label: "Rides you joined" },
  { table: "community_posts", columns: ["user_id"], label: "Your posts" },
  { table: "post_comments", columns: ["user_id"], label: "Your comments" },
  { table: "post_reactions", columns: ["user_id"], label: "Your reactions" },
  { table: "post_bookmarks", columns: ["user_id"], label: "Posts you saved" },
  { table: "saved_items", columns: ["user_id"], label: "Stays and places you saved" },
  { table: "stories", columns: ["user_id"], label: "Your stories" },
  { table: "community_members", columns: ["user_id"], label: "Clubs you're in" },
  { table: "event_rsvps", columns: ["user_id"], label: "Events you said you'd go to" },
  { table: "conversations", columns: ["participant_1", "participant_2"], label: "Your chats" },
  { table: "direct_messages", columns: ["sender_id"], label: "Messages you sent" },
  { table: "conversation_members", columns: ["user_id"], label: "Chats and groups you're in" },
  { table: "friend_requests", columns: ["sender_id", "receiver_id"], label: "Friend requests" },
  { table: "user_follows", columns: ["follower_id", "following_id"], label: "Who you follow and who follows you" },
  { table: "user_blocks", columns: ["blocker_id"], label: "People you blocked" },
  { table: "notifications", columns: ["user_id"], label: "Your notifications" },
  { table: "enquiries", columns: ["user_id"], label: "Enquiries you sent to stays" },
  { table: "listing_reviews", columns: ["user_id"], label: "Stay reviews you wrote" },
  { table: "place_reviews", columns: ["user_id"], label: "Place reviews you wrote" },
  { table: "stays", columns: ["owner_id", "submitted_by"], label: "Stays you host or added" },
  { table: "listing_claims", columns: ["user_id"], label: "Stays you claimed" },
  { table: "host_verification_requests", columns: ["user_id"], label: "Host verification requests" },
  { table: "destinations", columns: ["added_by"], label: "Places you added" },
  { table: "place_confirmations", columns: ["user_id"], label: "Places you confirmed" },
  { table: "help_points", columns: ["added_by"], label: "Help points you added" },
  { table: "help_point_confirmations", columns: ["user_id"], label: "Help points you confirmed" },
  { table: "road_reports", columns: ["user_id"], label: "Road reports you posted" },
  { table: "permit_documents", columns: ["user_id"], label: "Permit documents (file paths)" },
  { table: "permit_status", columns: ["user_id"], label: "Your permit tracker" },
  { table: "sos_requests", columns: ["user_id"], label: "SOS alerts you sent" },
  { table: "live_watch_links", columns: ["user_id"], label: "Tell home links" },
  { table: "user_badges", columns: ["user_id"], label: "Badges" },
  { table: "vibe_ratings", columns: ["rater_id"], label: "Vibe ratings you gave" },
];

export type FetchRows = (table: string, column: string, value: string) => Promise<Row[]>;

export interface DataExport {
  about: {
    app: "Ridgeloom";
    exported_at: string;
    account: { id: string; email: string | null };
    note: string;
    sections: Record<string, string>;
  };
  data: Record<string, Row[]>;
  /** Parts that couldn't be read this time, with the reason. */
  errors: Record<string, string>;
}

/**
 * Collects every source. Rows found through two columns (a friend request you
 * sent and received) appear once. A part that fails is listed under `errors`
 * instead of stopping the export.
 */
export async function collectExport(
  fetchRows: FetchRows,
  uid: string,
  email: string | null,
  now = new Date(),
  onProgress?: (done: number, total: number) => void,
): Promise<DataExport> {
  const data: Record<string, Row[]> = {};
  const errors: Record<string, string> = {};
  const sections: Record<string, string> = {};
  let done = 0;

  for (const src of EXPORT_SOURCES) {
    sections[src.table] = src.label;
    try {
      const seen = new Set<unknown>();
      const rows: Row[] = [];
      for (const col of src.columns) {
        for (const row of await fetchRows(src.table, col, uid)) {
          const key = row.id ?? JSON.stringify(row);
          if (seen.has(key)) continue;
          seen.add(key);
          rows.push(row);
        }
      }
      data[src.table] = rows;
    } catch (e) {
      errors[src.table] = (e as Error).message || "Couldn't read";
    }
    onProgress?.(++done, EXPORT_SOURCES.length + 1);
  }

  // Each trip's stops.
  const tripIds = (data.trips ?? []).map((t) => t.id).filter((id): id is string => typeof id === "string");
  sections.waypoints = "Stops on your trips";
  try {
    const stops: Row[] = [];
    for (const id of tripIds) stops.push(...(await fetchRows("waypoints", "trip_id", id)));
    data.waypoints = stops;
  } catch (e) {
    errors.waypoints = (e as Error).message || "Couldn't read";
  }
  onProgress?.(++done, EXPORT_SOURCES.length + 1);

  return {
    about: {
      app: "Ridgeloom",
      exported_at: now.toISOString(),
      account: { id: uid, email },
      note:
        "Everything Ridgeloom stores about you, as of the date above. Photos and documents are listed by their file path; download them from the app while signed in. Questions: see ridgeloom.netlify.app/privacy.",
      sections,
    },
    data,
    errors,
  };
}

export const exportFileName = (date = new Date()) => `ridgeloom-data-${date.toISOString().slice(0, 10)}.json`;

/** Reads your rows from Supabase as the signed-in user. */
export const supabaseFetchRows: FetchRows = async (table, column, value) => {
  // The export walks many tables; the generated types can't follow a table name
  // that's only known at run time.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).from(table).select("*").eq(column, value).limit(5000);
  if (error) throw new Error(error.message);
  return (data ?? []) as Row[];
};

/**
 * Hands the file to the person: a download on the website; in the app (where
 * the WebView can't download) it's written to the app's cache and opened in
 * the share sheet, to save to Files or send on.
 */
export async function saveExport(file: DataExport, name = exportFileName()): Promise<"downloaded" | "shared"> {
  const json = JSON.stringify(file, null, 2);
  if (isNative()) {
    const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([
      import("@capacitor/filesystem"),
      import("@capacitor/share"),
    ]);
    const { uri } = await Filesystem.writeFile({ path: name, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: "Your Ridgeloom data", url: uri, dialogTitle: "Save your Ridgeloom data" });
    return "shared";
  }
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}
