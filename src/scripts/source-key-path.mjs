/** @param {string} value */
export const normalize = (value) => value.normalize("NFKC").toLowerCase().replace(/\[\d*\]/g, "").trim();

/**
 * Follow the reference links to find shared keys such as home.request.url and search.endpoint.request.url.
 * @template {{group: {id: string}, name: string, child?: string, ruleMap: boolean}} Entry
 * @param {Entry[]} entries
 * @param {string} query
 */
export function matchPath(entries, query) {
  const path = query.endsWith(".$ref") ? ["$ref"] : query.replace(/^fragments\.[^.]+\./, "").split(".");
  /** @type {Set<string | undefined> | undefined} */
  let parents;
  for (const [i, part] of path.entries()) {
    const found = entries.filter(({ group, name }) => (!parents || parents.has(group.id)) && name === part);
    if (i === path.length - 1) return found;
    // Field maps allow names chosen by the author, e.g. parser.rootFields.next.path.
    if (parents?.has("*") || (parents?.has("fields") && !found.length)) {
      parents = new Set(["fieldRule"]);
    } else if (found.length) {
      parents = new Set(found.map(({ ruleMap, child }) => ruleMap ? "*" : child));
    } else {
      return [];
    }
  }
  return [];
}
