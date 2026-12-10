import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../map-view.js", import.meta.url), "utf8");
const context = vm.createContext({ window: {}, document: {} });
new vm.Script(source).runInContext(context);

test("map bounds parse PMTiles metadata and reject invalid extents", () => {
  assert.deepEqual(
    JSON.parse(JSON.stringify(context.layerBounds({
      antimeridian_adjusted_bounds: "68.1,6.7,97.4,37.1",
    }))),
    [[68.1, 6.7], [97.4, 37.1]],
  );
  assert.equal(context.layerBounds({ bounds: "west,south,east,north" }), null);
  assert.equal(context.layerBounds({ bounds: "10,20,5,30" }), null);
});

test("map overlay styles cover polygon, line and point vector layers", () => {
  const styles = context.createOverlayLayers([{ id: "districts" }, { id: "facilities" }]);
  assert.equal(styles.length, 6);
  assert.deepEqual(
    JSON.parse(JSON.stringify(styles.slice(0, 3).map((layer) => layer.type))),
    ["fill", "line", "circle"],
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(styles.map((layer) => layer["source-layer"]))),
    ["districts", "districts", "districts", "facilities", "facilities", "facilities"],
  );
});
