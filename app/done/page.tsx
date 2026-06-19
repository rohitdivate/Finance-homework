import { redirect } from "next/navigation";
import { loadSubmission } from "@/lib/auth-helpers";
import { Container, SiteHeader, SiteFooter } from "@/components/site";
import DoneView from "@/components/done-view";

export const dynamic = "force-dynamic";

export default async function DonePage() {
  const submission = await loadSubmission();
  if (!submission) redirect("/apply");
  if (submission.status !== "SUBMITTED") redirect("/exam");

  const completed = !!(submission.candidate.linkedinUrl && submission.candidate.resumeKey);

  return (
    <>
      <SiteHeader cta={false} />
      <Container className="py-14 sm:py-20 flex-1">
        <DoneView initialCompleted={completed} name={submission.candidate.name} percentile={submission.percentile} />
      </Container>
      <SiteFooter />
    </>
  );
}
