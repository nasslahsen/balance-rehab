import { Group, Vector3 } from "three";

import { fieldToWorld } from "./bodyPose.js";
import { Dial, PLAY } from "./kit.js";

// What the two reaching games share: a target for each hand that pops in and shows its time left.

/** Balloons or drums: one object per target, which pops in, turns and shows its time left. */
export function handTargets({ scene, make, ring, spin = true }) {
  const shown = new Map();
  return {
    update({ view, rest, aspect, time, dt }) {
      const live = new Set();
      for (const target of view?.kind === "targets" ? view.targets : []) {
        live.add(target.id);
        const at = fieldToWorld(target.point, rest, aspect);
        let item = shown.get(target.id);
        if (!item) {
          const radius = target.radius * rest.scale * 0.62;
          item = { group: new Group(), body: make(target, radius), dial: new Dial(radius * (ring ?? 1.45), "#FFFFFF", 0.016), age: 0, y: at.y };
          item.group.add(item.body, item.dial.object);
          item.group.position.set(at.x, at.y, 0.2);
          scene.add(item.group);
          shown.set(target.id, item);
        }
        item.age += dt;
        item.y += (at.y - item.y) * Math.min(1, dt * 9);
        item.group.position.x = at.x;
        item.group.position.y = item.y;
        const grow = Math.min(1, item.age / 0.28);
        item.group.scale.setScalar(1 + 2.2 * (grow - 1) ** 3 + 1.2 * (grow - 1) ** 2);
        item.body.rotation.z = Math.sin(time * 2.1 + at.x * 5) * 0.09;
        if (spin) item.body.rotation.y = time * 0.6;
        item.dial.set(target.progress);
      }
      for (const [id, item] of shown) {
        if (live.has(id)) continue;
        scene.remove(item.group);
        shown.delete(id);
      }
    },
  };
}

/** What the player looks at: the first target. */
export const lookAtTarget = ({ view, rest, aspect }) => (view?.targets?.length ? fieldToWorld(view.targets[0].point, rest, aspect) : null);
export const handSuccess = (before, now, { rest, aspect }) => {
  const left = new Set(now.targets.map((target) => target.id));
  const gone = before?.targets?.find((target) => !left.has(target.id));
  if (!gone) return null;
  const at = fieldToWorld(gone.point, rest, aspect);
  return { point: new Vector3(at.x, at.y, 0.3), color: gone.hand ? PLAY[gone.hand] : null };
};
