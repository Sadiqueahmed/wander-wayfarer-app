/**
 * "Stories from the road" on a festival page (Ride to the festival, step 4):
 * published stories riders wrote about convoys to this festival, any year.
 * Hidden until there is one.
 */
import { Section } from "@/components/design";
import StoryCard from "@/components/stories/StoryCard";
import { useFestivalRideStories } from "@/hooks/useTravelStories";

const FestivalRideStories = ({ festivalName }: { festivalName: string }) => {
  const { data: stories = [] } = useFestivalRideStories(festivalName);
  if (stories.length === 0) return null;
  return (
    <Section
      id="ride-stories"
      eyebrow="Ride to the festival"
      title="Stories from the road"
      description={`Riders who went to ${festivalName} in a convoy, in their own words.`}
      link={{ to: "/stories", label: "All stories" }}
    >
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stories.map((s) => (
          <li key={s.id}>
            <StoryCard story={s} />
          </li>
        ))}
      </ul>
    </Section>
  );
};

export default FestivalRideStories;
