/** An email address, kept left to right, that wraps after the "@" instead of in the middle of a word. */
export function EmailText({ email }: { email: string }) {
  const at = email.indexOf("@");
  return (
    <span dir="ltr" className="break-words">
      {at > 0 ? (
        <>
          {email.slice(0, at + 1)}
          <wbr />
          {email.slice(at + 1)}
        </>
      ) : (
        email
      )}
    </span>
  );
}
