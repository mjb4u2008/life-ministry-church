import Link from "next/link";
import { verifyUnsubscribeToken } from "@/lib/messaging";

export const dynamic = "force-dynamic";

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; status?: string }>;
}) {
  const { token, status } = await searchParams;
  let validToken = false;
  try { validToken = Boolean(verifyUnsubscribeToken(token)); }
  catch { validToken = false; }

  return (
    <div className="tide-page">
      <header className="tide-intro">
        {status === "success" ? (
          <>
            <h1>You’re unsubscribed</h1>
            <p>We will no longer send ministry updates to this contact. Contact the ministry if you would like to receive them again.</p>
          </>
        ) : status === "invalid" || !validToken ? (
          <>
            <h1>This link is not valid</h1>
            <p>Try the unsubscribe link in your most recent ministry email.</p>
          </>
        ) : (
          <>
            <h1>Stop ministry updates?</h1>
            <p>Confirm to stop receiving email reminders and announcements at this address.</p>
            <form action="/api/unsubscribe" className="mt-7" method="post">
              <input name="token" type="hidden" value={token} />
              <button className="tide-button" type="submit">Unsubscribe</button>
            </form>
          </>
        )}
        <Link className="mt-7 inline-block font-semibold underline underline-offset-4" href="/">Return home</Link>
      </header>
    </div>
  );
}
