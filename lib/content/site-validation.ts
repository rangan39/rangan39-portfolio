/**
 * Rules for the about page, contacts, listing entries and folders as edited
 * in the admin. Pure functions with no imports, so they run the same in the
 * Worker and in Node unit tests.
 */

export type Status = "draft" | "published";
export type Errors<Field extends string> = Partial<Record<Field, string>>;
export type Checked<Value, Field extends string> =
  | { ok: true; value: Value }
  | { ok: false; errors: Errors<Field> };

export const siteLimits = {
  lede: 2_000,
  body: 20_000,
  projectBody: 100_000,
  title: 120,
  contactLabel: 40,
  address: 254,
  entryName: 80,
  path: 160,
  meta: 40,
  href: 500,
} as const;

function object(input: unknown): Record<string, unknown> {
  return input && typeof input === "object" && !Array.isArray(input)
    ? (input as Record<string, unknown>)
    : {};
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function result<Value, Field extends string>(
  value: Value,
  errors: Errors<Field>,
): Checked<Value, Field> {
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, value };
}

function isStatus(value: unknown): value is Status {
  return value === "draft" || value === "published";
}

// ---------------------------------------------------------------- pages

export type PageInput = {
  /** Heading of a project page; null for about.txt. */
  title: string | null;
  ledeMarkdown: string;
  bodyMarkdown: string;
};

/**
 * about.txt needs an opening line and has no title. Project pages need a
 * title; their opening line is optional and their body can be longer.
 */
export function validatePage(
  input: unknown,
  { project = false }: { project?: boolean } = {},
): Checked<PageInput, keyof PageInput> {
  const raw = object(input);
  const value: PageInput = {
    title: project ? text(raw.title) : null,
    ledeMarkdown: text(raw.ledeMarkdown).replace(/\r\n?/g, "\n"),
    bodyMarkdown: text(raw.bodyMarkdown).replace(/\r\n?/g, "\n"),
  };
  const bodyLimit = project ? siteLimits.projectBody : siteLimits.body;
  const errors: Errors<keyof PageInput> = {};

  if (project && !value.title) errors.title = "Add a title.";
  else if (project && (value.title ?? "").length > siteLimits.title)
    errors.title = `Keep the title to ${siteLimits.title} characters or fewer.`;

  if (!value.ledeMarkdown && !project) errors.ledeMarkdown = "Add the opening line.";
  else if (value.ledeMarkdown.includes("\n\n"))
    errors.ledeMarkdown = "The opening line must be a single paragraph; move the rest into the body.";
  else if (value.ledeMarkdown.length > siteLimits.lede)
    errors.ledeMarkdown = `Keep the opening line to ${siteLimits.lede} characters or fewer.`;

  if (!value.bodyMarkdown) errors.bodyMarkdown = "Add the body.";
  else if (value.bodyMarkdown.length > bodyLimit)
    errors.bodyMarkdown = `Keep the body to ${bodyLimit.toLocaleString("en-US")} characters or fewer.`;
  return result(value, errors);
}

// ---------------------------------------------------------------- contacts

export const contactTypes = ["personal", "work"] as const;
export type ContactType = (typeof contactTypes)[number];
export type ContactInput = { type: ContactType; label: string; address: string };

// Deliberately simple: something@something.tld, no spaces or angle brackets.
const emailPattern = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

export function validateContacts(
  input: unknown,
): Checked<ContactInput[], `${ContactType}.${"label" | "address"}` | "contacts"> {
  const contacts = object(input).contacts;
  const list = Array.isArray(contacts) ? (contacts as unknown[]) : null;
  const errors: Errors<`${ContactType}.${"label" | "address"}` | "contacts"> = {};
  if (!list || list.length !== contactTypes.length) {
    errors.contacts = `Send exactly ${contactTypes.length} contacts: ${contactTypes.join(" and ")}.`;
    return { ok: false, errors };
  }

  const value: ContactInput[] = [];
  for (const type of contactTypes) {
    const raw = object(list.find((item) => object(item).type === type));
    const label = text(raw.label);
    const address = text(raw.address);
    if (!label) errors[`${type}.label`] = "Add a label.";
    else if (label.length > siteLimits.contactLabel)
      errors[`${type}.label`] = `Keep the label to ${siteLimits.contactLabel} characters or fewer.`;
    if (!emailPattern.test(address) || address.length > siteLimits.address)
      errors[`${type}.address`] = "Use an email address like name@example.com.";
    value.push({ type, label, address });
  }
  return result(value, errors);
}

// ---------------------------------------------------------------- entries

export type EntryField = "id" | "name" | "path" | "mode" | "meta" | "status" | "folderId" | "href";

export type EntryInput = {
  id: string;
  name: string;
  path: string;
  mode: string;
  meta: string;
  status: Status;
  /** null means the root of the listing. */
  folderId: string | null;
  /** Only for link entries; built-in views keep their view. */
  href: string | null;
};

// Entry ids double as URL paths (/about), so keep them plain.
// Entries and folders open at /<id>; these top-level paths already belong to
// the app, so an entry or folder with one of these ids could never be opened.
export const reservedIds: ReadonlySet<string> = new Set(["admin", "api", "media", "assets"]);
const entryIdPattern = /^[a-z][A-Za-z0-9-]{0,63}$/;
const modePattern = /^[-dlrwx]{1,10}$/;

/** True only for absolute http(s) URLs: keeps javascript: and friends out of hrefs. */
export function isSafeHref(href: string) {
  try {
    const url = new URL(href);
    return (url.protocol === "https:" || url.protocol === "http:") && Boolean(url.hostname);
  } catch {
    return false;
  }
}

export function validateEntry(
  input: unknown,
  { isLink }: { isLink: boolean },
): Checked<EntryInput, EntryField> {
  const raw = object(input);
  const folderId = raw.folderId === null || raw.folderId === "" || raw.folderId === undefined ? null : text(raw.folderId);
  const value: EntryInput = {
    id: text(raw.id),
    name: text(raw.name),
    path: text(raw.path),
    mode: text(raw.mode),
    meta: text(raw.meta),
    status: raw.status as Status,
    folderId,
    href: isLink ? text(raw.href) : null,
  };

  const errors: Errors<EntryField> = {};
  if (!entryIdPattern.test(value.id))
    errors.id = "Start with a lowercase letter; then letters, digits or hyphens (64 at most).";
  else if (reservedIds.has(value.id))
    errors.id = `"${value.id}" is already a site address (/${value.id}); pick another id.`;
  if (!value.name) errors.name = "Add the name shown in the listing.";
  else if (value.name.length > siteLimits.entryName)
    errors.name = `Keep the name to ${siteLimits.entryName} characters or fewer.`;
  if (!value.path.startsWith("~/r39/") || value.path.length > siteLimits.path)
    errors.path = `Start the path with ~/r39/ (${siteLimits.path} characters at most).`;
  if (!modePattern.test(value.mode)) errors.mode = "Use a mode like -rw, -rwx or drw.";
  if (value.meta.length > siteLimits.meta) errors.meta = `Keep this to ${siteLimits.meta} characters or fewer.`;
  if (!isStatus(value.status)) errors.status = 'Status must be "draft" or "published".';
  if (value.folderId !== null && !/^[a-z][a-z0-9-]{0,63}$/.test(value.folderId))
    errors.folderId = "Pick a folder from the list, or the root.";
  if (isLink) {
    if (!value.href || !isSafeHref(value.href) || value.href.length > siteLimits.href)
      errors.href = "Use a full web address starting with https:// (or http://).";
  }
  return result(value, errors);
}

// ---------------------------------------------------------------- folders

export type FolderField = "id" | "name" | "meta" | "status";
export type FolderInput = { id: string; name: string; meta: string | null; status: Status };

export function validateFolder(input: unknown): Checked<FolderInput, FolderField> {
  const raw = object(input);
  const meta = text(raw.meta);
  const value: FolderInput = {
    id: text(raw.id),
    name: text(raw.name),
    meta: meta || null,
    status: raw.status as Status,
  };
  const errors: Errors<FolderField> = {};
  if (!/^[a-z][a-z0-9-]{0,63}$/.test(value.id))
    errors.id = "Use lowercase letters, digits and hyphens, starting with a letter.";
  else if (reservedIds.has(value.id))
    errors.id = `"${value.id}" is already a site address (/${value.id}); pick another id.`;
  if (!value.name.endsWith("/") || value.name.length < 2 || value.name.length > siteLimits.entryName)
    errors.name = "Folder names end with a slash, like projects/.";
  if (meta.length > siteLimits.meta) errors.meta = `Keep this to ${siteLimits.meta} characters or fewer.`;
  if (!isStatus(value.status)) errors.status = 'Status must be "draft" or "published".';
  return result(value, errors);
}

// ---------------------------------------------------------------- order

/** A list of distinct ids; the repository checks they match what exists. */
export function validateOrder(input: unknown): Checked<{ scope: string; ids: string[] }, "scope" | "ids"> {
  const raw = object(input);
  const scope = text(raw.scope);
  const ids = Array.isArray(raw.ids) ? raw.ids.filter((id): id is string => typeof id === "string") : [];
  const errors: Errors<"scope" | "ids"> = {};
  if (!scope) errors.scope = 'Say what to reorder: "folders", "root", or a folder id.';
  if (!Array.isArray(raw.ids) || ids.length !== raw.ids.length || new Set(ids).size !== ids.length || ids.length > 500)
    errors.ids = "Send each id once, as a list of strings.";
  return result({ scope, ids }, errors);
}
