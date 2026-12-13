import type { Metadata } from "next";
import { Reflection } from "./Reflection";

export const metadata: Metadata = {
  title: "Ask the Word | L.I.F.E. Ministry",
  description: "Bring a question to Scripture, explore a passage and find one step to take today.",
};

export default function AskPage() {
  return <Reflection />;
}
