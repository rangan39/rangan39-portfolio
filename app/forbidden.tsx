export default function Forbidden() {
  return (
    <main className="archive-shell">
      <section className="vault" aria-label="r39 filesystem">
        <article className="document-view">
          <div className="document-body">
            <p className="document-eyebrow">403 / forbidden</p>
            <h2>Not allowed</h2>
            <p className="document-lede">
              This area needs a signed-in admin account.
            </p>
          </div>
        </article>
      </section>
    </main>
  );
}
