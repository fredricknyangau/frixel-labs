import Link from "next/link";

export default function ConsoleNotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-3 py-16">
      <h1 className="m-0 text-xl font-semibold">Not found</h1>
      <p className="m-0 text-sm text-text-secondary">That page or record does not exist, or you cannot see it.</p>
      <Link href="/" className="text-sm text-info underline">Back to Home</Link>
    </div>
  );
}
