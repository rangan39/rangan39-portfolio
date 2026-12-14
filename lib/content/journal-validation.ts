/**
 * Rules for journal posts written through the admin. Pure functions with no
 * imports, so they run the same in the Worker and in Node unit tests.
 */

export type PostStatus = "draft" | "published";

export type PostInput = {
  slug: string;
  title: string;
  date: string;
  summary: string;
  bodyMarkdown: string;
  status: PostStatus;
};

export type PostField = keyof PostInput;
export type FieldErrors = Partial<Record<PostField, string>>;

export type ValidationResult =
  | { ok: true; post: PostInput }
  | { ok: false; errors: FieldErrors };

export const postLimits = {
  slug: 80,
  title: 200,
  summary: 500,
  bodyMarkdown: 200_000,
} as const;

// Mirrors the CHECK on journal_posts.slug: lowercase letters, digits, hyphens.
const slugPattern = /^[a-z0-9][a-z0-9-]*$/;

function isRealDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

/** Turns a title into a slug suggestion, e.g. "Hello, World!" → "hello-world". */
export function slugify(title: string) {
  return title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, postLimits.slug)
    .replace(/-+$/, "");
}

/** Checks and normalises untrusted input (a parsed JSON body). */
export function validatePost(input: unknown): ValidationResult {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const post: PostInput = {
    slug: text(raw.slug).trim(),
    title: text(raw.title).trim(),
    date: text(raw.date).trim(),
    summary: text(raw.summary).trim(),
    // Keep the body as written; only line endings are normalised.
    bodyMarkdown: text(raw.bodyMarkdown).replace(/\r\n?/g, "\n"),
    status: raw.status as PostStatus,
  };

  const errors: FieldErrors = {};

  if (!post.slug) errors.slug = "Add a slug: it becomes the post's URL.";
  else if (post.slug.length > postLimits.slug)
    errors.slug = `Keep the slug to ${postLimits.slug} characters or fewer.`;
  else if (!slugPattern.test(post.slug))
    errors.slug = "Use lowercase letters, digits and hyphens, starting with a letter or digit.";

  if (!post.title) errors.title = "Add a title.";
  else if (post.title.length > postLimits.title)
    errors.title = `Keep the title to ${postLimits.title} characters or fewer.`;

  if (!isRealDate(post.date)) errors.date = "Use a real date in YYYY-MM-DD form.";

  if (!post.summary) errors.summary = "Add a one- or two-sentence summary.";
  else if (post.summary.length > postLimits.summary)
    errors.summary = `Keep the summary to ${postLimits.summary} characters or fewer.`;

  if (!post.bodyMarkdown.trim()) errors.bodyMarkdown = "Write the post body.";
  else if (post.bodyMarkdown.length > postLimits.bodyMarkdown)
    errors.bodyMarkdown = `The body is over ${postLimits.bodyMarkdown.toLocaleString("en-US")} characters; split it into several posts.`;

  if (post.status !== "draft" && post.status !== "published")
    errors.status = 'Status must be "draft" or "published".';

  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, post };
}
