/** Settings → Friends (R1.13): keep yourself out of Community → Find riders. */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";

const RiderSearchPrivacy = ({ userId }: { userId: string }) => {
  const qc = useQueryClient();
  const key = ["hide-from-search", userId];

  const { data: hidden = false, isLoading } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("hide_from_search").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return data?.hide_from_search ?? false;
    },
  });

  const save = useMutation({
    mutationFn: async (next: boolean) => {
      const { error } = await supabase.from("profiles").update({ hide_from_search: next }).eq("user_id", userId);
      if (error) throw error;
    },
    onMutate: (next) => qc.setQueryData(key, next),
    onSuccess: (_d, next) => toast.success(next ? "Hidden from rider search." : "Riders can find you by name again."),
    onError: (_e, next) => {
      qc.setQueryData(key, !next);
      toast.error("Couldn't save that. Try again.");
    },
  });

  return (
    <section className="flex items-start justify-between gap-4 rounded-2xl border border-border bg-card p-5" aria-labelledby="rider-search-heading">
      <div>
        <h2 id="rider-search-heading" className="font-display text-xl text-foreground">
          Hide me from rider search
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Riders who aren't your friends won't find you by name in Community search. Your friends still can, and people can
          still open your profile from your posts.
        </p>
      </div>
      <Switch
        checked={hidden}
        disabled={isLoading || save.isPending}
        onCheckedChange={(v) => save.mutate(v)}
        aria-labelledby="rider-search-heading"
        className="mt-1 shrink-0"
      />
    </section>
  );
};

export default RiderSearchPrivacy;
