// SITE_URL is undefined in the browser, so client imports must fail the build.
import "server-only";

const url = URL.parse(
  process.env.SITE_URL || "https://random.aidencarrera.com",
);

if (!url?.protocol.startsWith("http") || url.href !== `${url.origin}/`) {
  throw new Error(
    "SITE_URL must be an HTTP(S) origin such as https://example.com, without credentials, a path, a query, or a hash.",
  );
}

export const SITE_URL = url.origin;
