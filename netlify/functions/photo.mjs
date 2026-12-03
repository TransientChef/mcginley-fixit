import { getStore } from "@netlify/blobs";

export default async (req, context) => {
  const res = await getStore("photos").getWithMetadata(context.params.id, { type: "arrayBuffer" });
  if (!res) return new Response("Not found", { status: 404 });
  return new Response(res.data, {
    headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=31536000, immutable" },
  });
};

export const config = { path: "/api/photo/:id" };
