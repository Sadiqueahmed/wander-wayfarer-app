import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { z } from "zod";

export const testimonialSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(50, "Name must be less than 50 characters"),
  location: z.string().trim().max(50, "Location must be less than 50 characters").optional(),
  rating: z.number().min(1).max(5),
  message: z.string().trim().min(10, "Message must be at least 10 characters").max(500, "Message must be less than 500 characters"),
  trip_name: z.string().trim().max(100, "Trip name must be less than 100 characters").optional(),
});

export type TestimonialInput = z.infer<typeof testimonialSchema>;

export interface Testimonial {
  id: string;
  name: string;
  location: string | null;
  rating: number;
  message: string;
  trip_name: string | null;
  avatar_url: string | null;
  created_at: string;
}

export const useTestimonials = (limit = 10) => {
  return useQuery({
    queryKey: ["testimonials", limit],
    queryFn: async (): Promise<Testimonial[]> => {
      const { data, error } = await supabase
        .from("testimonials")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data || [];
    },
    refetchInterval: 30000, // Refresh every 30 seconds
  });
};

export const useSubmitTestimonial = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: TestimonialInput) => {
      // Validate input
      const validated = testimonialSchema.parse(input);

      const { data, error } = await supabase
        .from("testimonials")
        .insert({
          name: validated.name,
          location: validated.location || null,
          rating: validated.rating,
          message: validated.message,
          trip_name: validated.trip_name || null,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Thank you for your feedback!");
      queryClient.invalidateQueries({ queryKey: ["testimonials"] });
    },
    onError: (error) => {
      console.error("Error submitting testimonial:", error);
      toast.error("Failed to submit. Please try again.");
    },
  });
};
