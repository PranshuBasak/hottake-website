import type { Metadata } from "next";
import { CourseMap } from "@/components/learn/course-map";
import { learnModules, totalHours } from "@/lib/learn/course";

export const metadata: Metadata = {
  title: "Learn how HotTake is built",
  description: "An interactive course on how HotTake works: Rust host, phones as controllers, WebRTC, the game sandbox and making games.",
};

export default function LearnPage() {
  const modules = learnModules();
  const hours = totalHours();
  return (
    <div className="mx-auto max-w-5xl">
      <p className="eyebrow mb-3">Course</p>
      <h1 className="text-4xl font-extrabold sm:text-6xl">Learn how HotTake is built</h1>
      <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
        From an empty folder to phones-as-controllers: Rust, WebRTC, the game sandbox and making games. One short step at a time, with visuals you can
        step through and quizzes you can answer. Your progress stays in this browser.
      </p>
      <CourseMap modules={modules} hours={hours} />
    </div>
  );
}
