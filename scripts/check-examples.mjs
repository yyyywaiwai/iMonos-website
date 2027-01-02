import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const cwd = new URL("../public/examples/custom-sources/", import.meta.url);
const cli = process.env.MONOS_SOURCE_CLI || "monos-source-cli";
const run = (...args) => JSON.parse(execFileSync(cli, args, { cwd, encoding: "utf8" }));

const lookupSamples = ["WPT-Media", "XXF-HLS"];
for (const name of ["clips", "feed", "related", "folders", ...lookupSamples]) {
  const result = run("validate", `${name}.imonossource`, "--origin", "custom", "--json");
  assert.equal(result.valid, true);
  assert.deepEqual(result.issues.map((issue) => issue.code),
    lookupSamples.includes(name) ? ["missingThumbnail"] : [], name);
}

function test(name, path, response, ...options) {
  const url = "https://clips.example" + path;
  const result = run("test", `${name}.imonossource`, ...options,
    "--fixture-request", "GET", url, response, "--resolve-first");
  // The CLI matches URL substrings, so check the complete request separately.
  assert.equal(result.trace.find((step) => step.kind === "request").details.url, url);
  assert.equal(result.page.rawItemCount, result.page.itemCount);
  return result;
}

const clips = test("clips", "/videos", "clips.txt");
assert.deepEqual(clips.page.items.map((item) => item.altText), ["朝の海", "夕暮れの山"]);
assert.equal(clips.resolvedVideo.url, "https://clips.example/media/101.mp4");

const search = ["--endpoint", "search", "--query", "sea & sky"];
const path = "/api/videos?q=sea%20%26%20sky";
const first = test("feed", path, "page-1.json", ...search);
assert.deepEqual(first.page.next, { type: "cursor", value: "after-102" });
const last = test("feed", path + "&cursor=after-102", "page-2.json",
  ...search, "--cursor", first.page.next.value);
assert.deepEqual(last.page.items.map((item) => item.altText), ["星空の湖"]);
assert.equal(last.page.next, null);

const home = test("related", "/api/videos", "page-1.json");
const video = home.page.items[0];
assert.equal(video.shortId, "101");
const related = test("related", "/api/videos/101/related", "page-2.json",
  "--endpoint", "relatedVideos", "--short-id", video.shortId);
assert.deepEqual(related.page.items.map((item) => item.altText), ["星空の湖"]);

const folders = test("folders", "/folders", "folders.json");
assert.deepEqual(folders.resolvedPlayback, { mode: "sharedLink", host: "gofile.io" });
