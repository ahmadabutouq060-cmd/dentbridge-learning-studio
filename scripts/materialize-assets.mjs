import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import { basename, resolve } from "node:path";

// Only public project artwork is fetched. Never reads .env or sends account credentials.
const origin = new URL(process.argv[2] || "https://dentbridge-learning-studio.lovable.app");
if (origin.protocol !== "https:") throw new Error("Use the HTTPS origin of the owning project.");
const directory = resolve("public/assets/dentbridge");
await mkdir(directory, { recursive: true });
const manifests = (await readdir("src/assets")).filter((n) => n.endsWith(".asset.json"));
for (let i = 0; i < manifests.length; i += 4) {
  await Promise.all(
    manifests.slice(i, i + 4).map(async (name) => {
      const path = resolve("src/assets", name);
      const asset = JSON.parse(await readFile(path, "utf8"));
      const filename = basename(asset.original_filename);
      if (filename !== asset.original_filename || !/\.(png|webp|jpe?g)$/i.test(filename))
        throw new Error("Unsupported asset filename.");
      const source = asset.source_url || asset.url;
      const url = new URL(source, origin);
      if (url.origin !== origin.origin)
        throw new Error("Asset must belong to the supplied project origin.");
      const response = await fetch(url, { signal: AbortSignal.timeout(30000), redirect: "error" });
      if (!response.ok || !response.headers.get("content-type")?.startsWith("image/"))
        throw new Error(`Asset unavailable: ${filename}`);
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (!bytes.length || bytes.length > 8 * 1024 * 1024)
        throw new Error("Asset size out of bounds.");
      await writeFile(resolve(directory, filename), bytes);
      await writeFile(
        path,
        JSON.stringify(
          { ...asset, source_url: source, url: `/assets/dentbridge/${filename}` },
          null,
          2,
        ) + "\n",
      );
      console.log(`Included ${filename} (${bytes.length} bytes)`);
    }),
  );
}
