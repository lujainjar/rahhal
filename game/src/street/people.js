// The people on the street. Who they are and where they stand or walk is in people.json.
// Every person of one model is drawn in one go: the movements are worked out once, stored in a small
// picture (a "pose texture"), and the graphics card poses each copy. So 30 people cost about as much as one.
import * as T from 'three';
import { soles } from '../moves/feet.js';

const FPS = 20,
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  turn = (a, b) => ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;

// live: so many of them, the near ones, get a pose of their own in a second small picture, with the feet on the steps (crowd() in src/moves/feet.js)
export function bake(gltf, max, live = 0) {
  const root = gltf.scene,
    meshes = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => o.isSkinnedMesh && meshes.push(o));
  const sk = meshes[0].skeleton,
    n = sk.bones.length,
    clips = {};
  let H = 0;
  for (const a of gltf.animations) {
    const len = Math.min(a.duration, 8),
      f = Math.max(2, Math.round(len * FPS));
    clips[a.name.toLowerCase()] = { at: H, f, len, a, swing: /talk|work|cheer|phone|offer|laugh/i.test(a.name) };
    /* swing: played forwards and back */ H += f;
  }
  const data = new Uint16Array(n * 3 * H * 4),
    mx = new T.AnimationMixer(root),
    M = new T.Matrix4(),
    h = T.DataUtils.toHalfFloat;
  for (const c of Object.values(clips)) {
    mx.stopAllAction();
    mx.clipAction(c.a).reset().play();
    for (let f = 0; f < c.f; f++) {
      mx.setTime((f / c.f) * c.len);
      root.updateMatrixWorld(true);
      for (let b = 0; b < n; b++) {
        M.multiplyMatrices(sk.bones[b].matrixWorld, sk.boneInverses[b]);
        const e = M.elements,
          o = ((c.at + f) * n + b) * 12;
        for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) data[o + r * 4 + k] = h(e[k * 4 + r]);
      }
    }
  }
  const tx = new T.DataTexture(data, n * 3, H, T.RGBAFormat, T.HalfFloatType);
  tx.needsUpdate = true;
  const own = live ? new T.DataTexture(new Float32Array(n * 3 * live * 4), n * 3, live, T.RGBAFormat, T.FloatType) : null;
  if (own) own.needsUpdate = true;
  const u = { pose: { value: tx }, live: { value: own } },
    head = `attribute vec4 skinIndex, skinWeight, pA, pB; uniform highp sampler2D pose${live ? ',live' : ''}; mat4 PM;
mat4 bone(int b,int f){${live ? 'if(f<0)return transpose(mat4(texelFetch(live,ivec2(b*3,-1-f),0),texelFetch(live,ivec2(b*3+1,-1-f),0),texelFetch(live,ivec2(b*3+2,-1-f),0),vec4(0.,0.,0.,1.)));' : ''}vec4 r0=texelFetch(pose,ivec2(b*3,f),0),r1=texelFetch(pose,ivec2(b*3+1,f),0),r2=texelFetch(pose,ivec2(b*3+2,f),0);return transpose(mat4(r0,r1,r2,vec4(0.,0.,0.,1.)));}
mat4 at(int f){return bone(int(skinIndex.x),f)*skinWeight.x+bone(int(skinIndex.y),f)*skinWeight.y+bone(int(skinIndex.z),f)*skinWeight.z+bone(int(skinIndex.w),f)*skinWeight.w;}
void pm(){PM=at(int(pA.x))*(1.-pA.z)+at(int(pA.y))*pA.z;if(pA.w>.01)PM=PM*(1.-pA.w)+(at(int(pB.x))*(1.-pB.z)+at(int(pB.y))*pB.z)*pA.w;}\n`;
  const patch = (depth) => (s) => {
    s.uniforms.pose = u.pose;
    if (live) s.uniforms.live = u.live;
    s.vertexShader =
      head +
      s.vertexShader
        .replace(
          '#include <begin_vertex>',
          (depth ? 'pm();\n' : '') + '#include <begin_vertex>\ntransformed=(PM*vec4(transformed,1.)).xyz;',
        )
        .replace(
          '#include <beginnormal_vertex>',
          depth ? '#include <beginnormal_vertex>' : '#include <beginnormal_vertex>\npm();objectNormal=mat3(PM)*objectNormal;',
        );
  };
  const A = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4),
    B = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4);
  A.setUsage(T.DynamicDrawUsage);
  B.setUsage(T.DynamicDrawUsage);
  const parts = meshes.map((m) => {
    const g = m.geometry.clone(),
      mt = m.material.clone();
    g.morphAttributes = {};
    g.setAttribute('pA', A);
    g.setAttribute('pB', B);
    mt.onBeforeCompile = patch(false);
    mt.customProgramCacheKey = () => (live ? 'crowd-live' : 'crowd');
    if (mt.transparent) {
      mt.transparent = false;
      mt.alphaTest = 0.5;
    }
    const im = new T.InstancedMesh(g, mt, max);
    im.castShadow = im.receiveShadow = true;
    im.frustumCulled = false;
    im.count = 0;
    const dm = new T.MeshDepthMaterial({
      depthPacking: T.RGBADepthPacking,
      map: mt.alphaTest ? mt.map : null,
      alphaTest: mt.alphaTest,
    });
    dm.onBeforeCompile = patch(true);
    dm.customProgramCacheKey = () => (live ? 'crowd-depth-live' : 'crowd-depth');
    im.customDepthMaterial = dm;
    return im;
  });
  return { clips, parts, A, B, n: 0, live: own, rows: live, data, bones: n, soles: live ? soles(meshes) : null };
}

// which two poses to mix at time t
export const frame = (c, t, arr, o) => {
  if (c.swing) {
    const u = (t / c.len) % 2,
      x = Math.min((u > 1 ? 2 - u : u) * (c.f - 1), c.f - 1.001),
      a = Math.max(0, x | 0);
    arr[o] = c.at + a;
    arr[o + 1] = c.at + a + 1;
    arr[o + 2] = x - a;
    return;
  }
  const x = ((((t / c.len) % 1) + 1) % 1) * c.f,
    a = x | 0;
  arr[o] = c.at + a;
  arr[o + 1] = c.at + ((a + 1) % c.f);
  arr[o + 2] = x - a;
};

/* api: { scene, cam, phys, R, line, ends, G, onWalk, shops, ball, low, player } */
export async function makePeople(api, cast, loadModel) {
  const { scene, cam, phys, R, line, ends, G, onWalk, shops, ball, low, player } = api,
    kinds = {},
    all = [],
    stat = R.QueryFilterFlags.EXCLUDE_KINEMATIC | R.QueryFilterFlags.EXCLUDE_DYNAMIC;
  const list = cast.people.slice(0, low ? (cast.phoneLimit ?? 14) : 99),
    first = ends[0] - 14,
    last = ends[1] + 14;
  await Promise.all(
    [...new Set(list.map((p) => p.who))].map(async (w) => {
      const k = (kinds[w] = bake(await loadModel(w), list.filter((p) => p.who === w).length));
      k.info = cast.models[w] ?? {};
      scene.add(...k.parts);
    }),
  );

  /* A clear line along each pavement: one sideways distance for every metre, going round lamps, chairs and bins. */
  const caps = new R.Capsule(0.42, 0.3),
    free = (i, s, o) => {
      const q = onWalk(clamp(i, 0, line.length - 1), s, o),
        y = G(q.x, q.z) + 0.98;
      return !phys.intersectionWithShape({ x: q.x, y, z: q.z }, { x: 0, y: 0, z: 0, w: 1 }, caps, stat);
    };
  const lanes = {};
  for (const s of [-1, 1])
    for (const [k, want] of [
      [0, 3.6],
      [1, 4.25],
    ]) {
      const raw = [];
      for (let i = first; i <= last; i++) {
        const c = [want, want - 0.2, want + 0.2, want - 0.4, want + 0.35, 3.4, 3.2, 2.7, 2.4, 2.1, 1.0, 0.6];
        raw.push(c.find((o) => o < 4.5 && free(i - 1, s, o) && free(i, s, o) && free(i + 1, s, o)) ?? 1);
      }
      lanes[s + '|' + k] = raw.map((_, i) => {
        let t = 0,
          w = 0;
        for (let j = -2; j <= 2; j++)
          if (raw[i + j] !== undefined) {
            t += Math.min(raw[i + j], raw[i]);
            w++;
          }
        return t / w;
      });
    }

  const ray = new R.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }),
    floor = (x, y, z) => {
      ray.origin = { x, y: y + 1.1, z };
      const h = phys.castRay(ray, 3, true, stat);
      return h ? y + 1.1 - h.timeOfImpact : G(x, z);
    };
  for (const c of list) {
    const k = kinds[c.who],
      scale = c.scale ?? k.info.scale ?? 1,
      p = {
        c,
        k,
        role: c.role,
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        speed: 0,
        clip: 'idle',
        prev: 'idle',
        t: Math.random() * 5,
        pt: 0,
        w: 0,
        wait: 0,
        met: 0,
        dodge: 0,
        scale,
        pace: (k.info.pace ?? 1.2) * scale,
        runPace: (k.info.run ?? 2.9) * scale,
      };
    if (p.role === 'seller') {
      const s = shops.filter((s) => s.kind === c.shop)[c.nth ?? 0];
      if (!s) continue;
      const v = new T.Vector3((c.x ?? 0.24) * s.w, 0.1, c.z ?? -0.42).applyMatrix4(s.m),
        f = new T.Vector3(0, 0, 1).transformDirection(s.m);
      Object.assign(p, { x: v.x, y: v.y, z: v.z, yaw: Math.atan2(f.x, f.z) });
      p.home = p.yaw;
    }
    if (p.role === 'walker') {
      p.i = ends[0] + c.at;
      p.dir = c.dir ?? 1;
      p.lane = lanes[(c.side ?? 1) + '|' + (c.lane ?? 0)];
      p.want = c.speed ?? 1.2;
    }
    if (p.role === 'kid') {
      const q = onWalk(ends[0] + c.at, 1, c.off);
      Object.assign(p, { x: q.x, z: q.z, hx: q.x, hz: q.z });
    }
    if (p.role === 'stander') {
      const q = onWalk(ends[0] + c.at, c.side ?? 1, c.off ?? 4);
      Object.assign(p, { x: q.x, z: q.z, yaw: q.yaw + (c.turn ?? 0) });
      p.home = p.yaw;
    }
    if (p.role === 'walker') place(p);
    if (p.role !== 'seller') p.y = G(p.x, p.z);
    p.body = phys.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, p.y + 0.85 * scale, p.z));
    phys.createCollider(R.ColliderDesc.capsule(0.55 * scale, 0.26 * scale), p.body);
    all.push(p);
  }
  function place(p) {
    const i = clamp(p.i, first, last - 0.001),
      a = i | 0,
      f = i - a,
      l = p.lane,
      o = l[a - first] * (1 - f) + (l[a - first + 1] ?? l[a - first]) * f + p.dodge,
      s = p.c.side ?? 1,
      A = line[clamp(a, 0, line.length - 1)],
      B = line[clamp(a + 1, 0, line.length - 1)],
      x = A.x + (B.x - A.x) * f,
      z = A.z + (B.z - A.z) * f;
    const nx = x - A.tz * o * s,
      nz = z + A.tx * o * s;
    p.mx = nx - p.x;
    p.mz = nz - p.z;
    p.x = nx;
    p.z = nz;
  }
  const play = (p, c) => {
    if (c === 'cheer' && !p.k.clips.cheer) c = 'idle';
    if (!p.k.clips[c])
      c = p.k.clips[c === 'run' ? 'walk' : c === 'wave' ? 'talk' : 'idle']
        ? c === 'run'
          ? 'walk'
          : c === 'wave'
            ? 'talk'
            : 'idle'
        : Object.keys(p.k.clips)[0];
    if (p.clip !== c) {
      p.prev = p.clip;
      p.pt = p.t;
      p.clip = c;
      p.t = c === 'idle' || c === 'walk' ? Math.random() * p.k.clips[c].len : 0;
      p.w = 1;
    }
  };
  const go = (p, tx, tz, v, dt) => {
    const dx = tx - p.x,
      dz = tz - p.z,
      d = Math.hypot(dx, dz);
    if (d < 0.15) {
      p.speed *= 0.6;
      return true;
    }
    p.yaw += turn(p.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 9);
    p.speed += (Math.min(v, d * 3) - p.speed) * Math.min(1, dt * 6);
    p.x += Math.sin(p.yaw) * p.speed * dt;
    p.z += Math.cos(p.yaw) * p.speed * dt;
    return false;
  };
  const kids = all.filter((p) => p.role === 'kid');
  let chaser = null,
    target = null,
    lost = 0;
  const mid = kids.length
    ? { x: kids.reduce((s, k) => s + k.hx, 0) / kids.length, z: kids.reduce((s, k) => s + k.hz, 0) / kids.length }
    : null;

  function update(dt) {
    const P = player();
    for (const p of all) {
      const dx = P.x - p.x,
        dz = P.z - p.z,
        d = Math.hypot(dx, dz);
      if (p.role === 'walker') {
        p.met -= dt;
        if (d < 2.6 && p.met < 0 && P.speed < 2) {
          p.met = 40;
          p.wait = 3.2;
          p.greet = p.c.greet ?? 'wave';
        }
        if (p.wait > 0) {
          p.wait -= dt;
          p.speed = 0;
          p.yaw += turn(p.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 6);
          play(p, d < 5 ? p.greet : 'idle');
        } else {
          let dodge = 0,
            slow = 1;
          const fx = Math.sin(p.yaw),
            fz = Math.cos(p.yaw),
            see = (ox, oz) => {
              const ax = ox - p.x,
                az = oz - p.z,
                along = ax * fx + az * fz,
                side = ax * fz - az * fx;
              if (along > 0 && along < 1.9 && Math.abs(side) < 0.6) {
                dodge = -0.5;
                if (along < 0.75) slow = 0.35;
              }
            };
          see(P.x, P.z);
          for (const q of all) if (q !== p && (q.c.with !== p.c.with) | !p.c.with) see(q.x, q.z);
          p.dodge += (dodge - p.dodge) * Math.min(1, dt * 1.6);
          p.speed += (p.want * slow - p.speed) * Math.min(1, dt * 4);
          p.i += p.dir * p.speed * dt;
          if (p.i > last - 2) p.dir = -1;
          if (p.i < first + 2) p.dir = 1;
          place(p);
          if (Math.hypot(p.mx, p.mz) > 1e-4) p.yaw += turn(p.yaw, Math.atan2(p.mx, p.mz)) * Math.min(1, dt * 5);
          play(p, 'walk');
        }
      } else if (p.role === 'kid' && mid) {
        const b = ball.translation(),
          v = ball.linvel(),
          bs = Math.hypot(v.x, v.z),
          kick = p === chaser;
        if (kick) {
          const ax = target.hx - b.x,
            az = target.hz - b.z,
            l = Math.hypot(ax, az) || 1;
          const near = Math.hypot(b.x - p.x, b.z - p.z);
          if (near < 0.62 && bs < 3.5) {
            const f = 3.6 + Math.random() * 1.6;
            ball.setLinvel({ x: (ax / l) * f, y: 0.8 + Math.random(), z: (az / l) * f }, true);
            ball.setAngvel({ x: (az / l) * 9, y: 0, z: (-ax / l) * 9 }, true);
            chaser = null;
            p.rest = 1.6;
          } else go(p, b.x - (ax / l) * 0.35, b.z - (az / l) * 0.35, near > 1.2 ? 2.6 : 1.6, dt);
        } else if ((p.rest = (p.rest ?? 0) - dt) > 0) p.speed = 0;
        else if (go(p, p.hx, p.hz, 1.8, dt)) p.yaw += turn(p.yaw, Math.atan2(b.x - p.x, b.z - p.z)) * Math.min(1, dt * 5);
        play(p, p.rest > 0 ? 'cheer' : p.speed > 1.7 ? 'run' : p.speed > 0.25 ? 'walk' : 'idle');
      } else {
        // sellers and people standing: look at you and talk when you come close
        const close = d < 3.4;
        p.yaw += turn(p.yaw, close ? p.home + clamp(turn(p.home, Math.atan2(dx, dz)), -1.1, 1.1) : p.home) * Math.min(1, dt * 3);
        if (close && !p.hi) {
          p.hi = 1;
          p.say = 3;
        }
        if (d > 6) p.hi = 0;
        p.say = (p.say ?? 0) - dt;
        play(p, close ? (p.say > 0 ? 'wave' : 'talk') : (p.c.clip ?? 'idle'));
      }
      if (p.role !== 'seller') {
        const y = floor(p.x, p.y, p.z);
        p.y += (y - p.y) * Math.min(1, dt * 14);
      }
      p.body.setNextKinematicTranslation({ x: p.x, y: p.y + 0.85 * p.scale, z: p.z });
    }
    if (mid && kids.length > 1) {
      const b = ball.translation(),
        far = Math.hypot(b.x - mid.x, b.z - mid.z),
        pd = Math.hypot(P.x - b.x, P.z - b.z);
      if (far < 11) {
        lost = 0;
        if (!chaser && Math.hypot(ball.linvel().x, ball.linvel().z) < 2.2) {
          const r = kids
            .filter((k) => !(k.rest > 0))
            .sort((a, c) => Math.hypot(a.x - b.x, a.z - b.z) - Math.hypot(c.x - b.x, c.z - b.z));
          chaser = r[0] ?? null;
          const o = kids.filter((k) => k !== chaser);
          target = o[Math.floor(Math.random() * o.length)];
        }
      } else {
        chaser = null;
        lost += dt;
        if (lost > 6 && pd > 4) {
          const y = G(mid.x, mid.z) + 0.5;
          ball.setTranslation({ x: mid.x, y, z: mid.z }, true);
          ball.setLinvel({ x: 0, y: 0, z: 0 }, true);
          lost = 0;
        }
      }
    }
    draw(dt);
  }
  const M = new T.Matrix4(),
    Q = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0),
    pv = new T.Vector3(),
    sv = new T.Vector3(),
    fw = new T.Vector3();
  function draw(dt) {
    for (const w in kinds) kinds[w].n = 0;
    cam.getWorldDirection(fw);
    const reach = low ? 48 : 85;
    for (const p of all) {
      const rate = p.clip === 'walk' ? p.speed / p.pace : p.clip === 'run' ? p.speed / p.runPace : 1;
      p.t += dt * clamp(rate, 0.4, 1.8);
      p.pt += dt;
      p.w = Math.max(0, p.w - dt * 4);
      const ax = p.x - cam.position.x,
        az = p.z - cam.position.z,
        d = Math.hypot(ax, az);
      if (d > reach || (d > 7 && ax * fw.x + az * fw.z < 0)) continue;
      const k = p.k,
        n = k.n++;
      frame(k.clips[p.clip], p.t, k.A.array, n * 4);
      k.A.array[n * 4 + 3] = p.w;
      frame(k.clips[p.prev], p.pt, k.B.array, n * 4);
      M.compose(pv.set(p.x, p.y, p.z), Q.setFromAxisAngle(up, p.yaw), sv.setScalar(p.scale));
      for (const m of k.parts) m.setMatrixAt(n, M);
    }
    for (const w in kinds) {
      const k = kinds[w];
      k.A.needsUpdate = k.B.needsUpdate = true;
      for (const m of k.parts) {
        m.count = k.n;
        m.visible = k.n > 0;
        m.instanceMatrix.needsUpdate = true;
      }
    }
  }
  return { update, all, lanes, kinds };
}
