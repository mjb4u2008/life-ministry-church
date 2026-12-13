import { GatheringExperience } from "@/components/gatherings";
import { ReminderSection } from "@/components/ReminderSignup";

export default async function WatchPage({ searchParams }: { searchParams: Promise<{ session?: string; date?: string }> }) {
  const { session, date } = await searchParams;
  return (
    <div className="tide-page">
      <GatheringExperience mode="watch" initialSession={session} initialDate={date} key={session + "-" + date} />
      <ReminderSection />
    </div>
  );
}
