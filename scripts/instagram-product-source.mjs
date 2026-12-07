export function instagramProductSource(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" || !["instagram.com", "www.instagram.com"].includes(url.host)
    || url.username || url.password || !/^\/(p|reel)\/[A-Za-z0-9_-]+\/?$/.test(url.pathname)) {
    throw new Error("Indique a ligação pública para a publicação ou reel do produto no Instagram.");
  }
  return `https://www.instagram.com${url.pathname.replace(/\/$/, "")}/`;
}
