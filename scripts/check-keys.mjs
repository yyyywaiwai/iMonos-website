import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sections } from "../src/data/source-keys.mjs";
import { matchPath, normalize } from "../src/scripts/source-key-path.mjs";

const file = new URL("../public/examples/custom-sources/source-definition.schema.json", import.meta.url);
const schema = JSON.parse(readFileSync(file, "utf8"));
const groups = sections.flatMap((section) => section.groups);
const ids = new Set(groups.map((group) => group.id));
assert.equal(ids.size, groups.length);

// The schema describes both expanded definitions and ones with local fragment references.
const root = schema.else.properties;
const definitions = {
  ...root, ...schema.$defs,
  reference: schema.$defs.referenceSyntax,
  startupProbe: root.availability.properties.startupProbe,
};

function compare(id, entries, keys, required) {
  assert.deepEqual(entries.map(([key]) => key).sort(), keys.sort(), id);
  const mandatory = entries.filter(([, , need]) => need === "必須").map(([key]) => key);
  assert.deepEqual(mandatory.sort(), required.sort(), id + " (required)");
}

const top = groups.filter((group) => !group.path).flatMap((group) => group.keys);
compare("root", top, Object.keys(schema.then.properties), schema.required);
for (const group of groups) {
  for (const [name, , , text, child] of group.keys) {
    if (child) assert(ids.has(child), group.id + "." + name + " → " + child);
    assert.equal(text.split("`").length % 2, 1, group.id + "." + name);
  }
  if (!group.path) continue;
  if (group.id === "fields") {
    // The schema permits custom names. These are the names interpreted by the app.
    compare(group.id, group.keys, [
      "id", "shortId", "detailURL", "redirectURL", "tweetURL", "directVideoURL",
      "thumbnailURL", "altText", "username", "tweetId",
    ], ["id"]);
    continue;
  }
  const definition = definitions[group.id];
  const variants = (definition.anyOf ?? [definition]).filter((variant) => variant.properties);
  const keys = [...new Set(variants.flatMap((variant) => Object.keys(variant.properties)))];
  const required = keys.filter((key) => variants.every((variant) => variant.required?.includes(key)));
  compare(group.id, group.keys, keys, required);
}

const entries = groups.flatMap((group) => group.keys.map(([key, type, , , child]) => ({
  group, name: normalize(key), child, ruleMap: child === "fieldRule" && type === "辞書",
})));
const find = (path) => matchPath(entries, normalize(path));
for (const entry of entries) {
  const path = entry.group.path ? entry.group.path + "." + entry.name : entry.name;
  assert(find(path).includes(entry), path);
}
assert.equal(find("id").length, 5);
assert.deepEqual(find("search.endpoint.request.url"), find("home.request.url"));
assert.deepEqual(find("urlLookup.endpoint.request.url"), find("home.request.url"));
assert.deepEqual(find("urlLookup.input.page.regex"), find("home.parser.fields.id.regex"));
assert.deepEqual(find("relatedVideos.endpoint.request.url"), find("home.request.url"));
assert.equal(find("relatedVideos.mode").length, 1);
assert.deepEqual(find("search.endpoint.pagination.followNextLink"), find("home.pagination.followNextLink"));
assert.equal(find("videoResolver[0].embeddedPlayer.frameHosts").length, 1);
assert.deepEqual(find("videoResolver[0].username.path"), find("home.parser.fields.username.path"));
assert.deepEqual(find("home.prepareSteps[0].extract.edition.path"), find("home.parser.fields.id.path"));
assert.deepEqual(find("home.request.unknownKey"), []);
