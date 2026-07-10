import { prisma } from "./prisma";
import { readCandidateSession, tokenHash } from "./session";

/** Load the candidate's submission bound to the current signed session cookie. */
export async function loadSubmission() {
  const sess = await readCandidateSession();
  if (!sess) return null;
  const submission = await prisma.submission.findUnique({
    where: { id: sess.submissionId },
    include: { candidate: true },
  });
  if (!submission) return null;
  if (submission.sessionTokenHash !== tokenHash(sess.token)) return null;
  return submission;
}
