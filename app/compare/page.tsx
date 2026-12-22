import { OpportunityCompare } from "@/components/opportunity-compare";

export const metadata = {
  title: "Compare Opportunities | RAHGO",
  description: "Compare published opportunity details side by side.",
};

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ ids?: string | string[] }> }) {
  const params = await searchParams;
  const ids = Array.isArray(params.ids) ? params.ids : params.ids ? [params.ids] : [];
  return <OpportunityCompare ids={ids} />;
}
