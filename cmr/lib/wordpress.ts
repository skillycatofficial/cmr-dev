import type { Metadata } from "next";
import { decode } from "he";

const WORDPRESS_URL =
  process.env.NEXT_PUBLIC_WORDPRESS_URL || "http://test.local";

// WordPress returns title/excerpt/etc. HTML-entity-encoded (e.g. "&#8217;")
// since its own REST API assumes the consumer renders them as HTML. We render
// most fields as plain text via JSX, so decode entities everywhere except
// `content`, which is injected as raw HTML via dangerouslySetInnerHTML and is
// already valid markup as-is.
function decodeEntitiesDeep<T>(value: T, key?: string): T {
  if (typeof value === "string") {
    return (key === "content" ? value : decode(value)) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => decodeEntitiesDeep(item)) as T;
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, decodeEntitiesDeep(v, k)]),
    ) as T;
  }
  return value;
}

class WordPressAPIError extends Error {
  constructor(
    public status: number,
    endpoint: string,
    public code?: string,
  ) {
    super(`WordPress API returned ${status}: ${endpoint}`);
    this.name = "WordPressAPIError";
  }
}
function failBuildOnApiError(error: unknown, allowNotFound = false) {
  if (process.env.CMR_BUILD_RATE_LIMIT === "1" &&
      !(allowNotFound && error instanceof WordPressAPIError && error.status === 404)) {
    throw error;
  }
}

// Pace build-time WordPress calls to leave headroom on the shared host.
const buildFetchState = globalThis as typeof globalThis & {
  cmrNextFetchAt?: number;
};
async function waitForBuildFetchSlot() {
  if (process.env.CMR_BUILD_RATE_LIMIT !== "1") return;
  const now = Date.now();
  const slot = Math.max(now, buildFetchState.cmrNextFetchAt ?? now);
  buildFetchState.cmrNextFetchAt = slot + 250;
  if (slot > now)
    await new Promise((resolve) => setTimeout(resolve, slot - now));
}

export async function fetchAPI(endpoint: string) {
  const url = `${WORDPRESS_URL}${endpoint}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    await waitForBuildFetchSlot();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    let res: Response;
    try {
      res = await fetch(url, {
        next: { revalidate: 60 },
        signal: controller.signal,
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        throw new Error(`WordPress API request timed out: ${endpoint}`);
      }
      throw err;
    } finally {
      clearTimeout(timeout);
    }
    if (res.ok) {
      return decodeEntitiesDeep(await res.json());
    }
    if (res.status >= 500 && attempt < 2) {
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
      continue;
    }
    const code =
      res.status === 404
        ? await res
            .json()
            .then((body) => body?.code)
            .catch(() => undefined)
        : undefined;
    throw new WordPressAPIError(res.status, endpoint, code);
  }
  throw new Error(`WordPress API request failed: ${endpoint}`);
}
export async function getHeroSlides() {
  try {
    return await fetchAPI("/wp-json/cmr/v1/hero-slides");
  } catch (error) {
    failBuildOnApiError(error);
    console.error("Error fetching hero slides from WordPress:", error);
    return [];
  }
}

export async function getAllProjects() {
  try {
    return await fetchAPI("/wp-json/cmr/v1/projects");
  } catch (error) {
    failBuildOnApiError(error);
    console.error("Error fetching projects from WordPress:", error);
    return [];
  }
}

export async function getProjectBySlug(slug: string) {
  try {
    return await fetchAPI(`/wp-json/cmr/v1/projects/${slug}`);
  } catch (error) {
    failBuildOnApiError(error, true);
    console.error(
      `Error fetching project by slug ${slug} from WordPress:`,
      error,
    );
    if (
      error instanceof WordPressAPIError &&
      error.status === 404 &&
      error.code === "no_project"
    )
      return null;
    throw error;
  }
}

export async function getAllPosts() {
  try {
    return await fetchAPI("/wp-json/cmr/v1/posts");
  } catch (error) {
    failBuildOnApiError(error);
    console.error("Error fetching posts from WordPress:", error);
    return [];
  }
}

export async function getPostBySlug(slug: string) {
  try {
    return await fetchAPI(`/wp-json/cmr/v1/posts/${slug}`);
  } catch (error) {
    failBuildOnApiError(error, true);
    console.error(`Error fetching post by slug ${slug} from WordPress:`, error);
    if (
      error instanceof WordPressAPIError &&
      error.status === 404 &&
      error.code === "no_post"
    )
      return null;
    throw error;
  }
}

export async function getCareers() {
  try {
    return await fetchAPI("/wp-json/cmr/v1/careers");
  } catch (error) {
    failBuildOnApiError(error);
    console.error("Error fetching careers from WordPress:", error);
    return [];
  }
}

export async function getGalleryItems() {
  try {
    return await fetchAPI("/wp-json/cmr/v1/gallery");
  } catch (error) {
    failBuildOnApiError(error);
    console.error("Error fetching gallery items from WordPress:", error);
    return [];
  }
}

export async function getAwards() {
  try {
    return await fetchAPI("/wp-json/cmr/v1/awards");
  } catch (error) {
    failBuildOnApiError(error);
    console.error("Error fetching awards from WordPress:", error);
    return [];
  }
}

export interface PageSeo {
  title?: string;
  description?: string;
  keywords?: string;
  canonical?: string;
}

export interface WordPressPage {
  id: number;
  title: string;
  slug: string;
  seo: PageSeo;
}

export async function getPageBySlug(
  slug: string,
): Promise<WordPressPage | null> {
  try {
    return await fetchAPI(`/wp-json/cmr/v1/pages/${slug}`);
  } catch (error) {
    failBuildOnApiError(error, true);
    console.error(`Error fetching page ${slug} from WordPress:`, error);
    return null;
  }
}

export async function getPageMetadata(
  slug: string,
  defaults: Metadata,
): Promise<Metadata> {
  const page = await getPageBySlug(slug);
  if (!page || !page.seo) return defaults;

  const { title, description, canonical, keywords } = page.seo;
  const merged: Metadata = { ...defaults };

  if (title && title.trim()) {
    // `absolute` bypasses the root layout's title template ('%s | CMR Developers') —
    // WordPress-authored titles are already complete and shouldn't get the suffix appended again.
    merged.title = { absolute: title };
    if (merged.openGraph) merged.openGraph.title = title;
    if (merged.twitter) merged.twitter.title = title;
  }

  if (description && description.trim()) {
    merged.description = description;
    if (merged.openGraph) merged.openGraph.description = description;
    if (merged.twitter) merged.twitter.description = description;
  }

  if (canonical && canonical.trim()) {
    merged.alternates = {
      ...defaults.alternates,
      canonical,
    };
    if (merged.openGraph) merged.openGraph.url = canonical;
  }

  if (keywords && keywords.trim()) {
    merged.keywords = keywords.split(",").map((k) => k.trim());
  }

  return merged;
}
