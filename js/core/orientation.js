const RAD = Math.PI / 180;

function multiply(a, b, out) {
  const x = a.x * b.w + a.w * b.x + a.y * b.z - a.z * b.y;
  const y = a.y * b.w + a.w * b.y + a.z * b.x - a.x * b.z;
  const z = a.z * b.w + a.w * b.z + a.x * b.y - a.y * b.x;
  const w = a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z;
  out.x = x; out.y = y; out.z = z; out.w = w;
  return out;
}

const CAMERA_ALIGNMENT = { x: -Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 };

export function orientationQuaternion(alpha, beta, gamma, screenAngle, out = {}) {
  // YXZ Euler rotation, followed by the device-to-camera and display rotations.
  const x = beta * RAD / 2, y = alpha * RAD / 2, z = -gamma * RAD / 2;
  const c1 = Math.cos(x), c2 = Math.cos(y), c3 = Math.cos(z);
  const s1 = Math.sin(x), s2 = Math.sin(y), s3 = Math.sin(z);
  out.x = s1 * c2 * c3 + c1 * s2 * s3;
  out.y = c1 * s2 * c3 - s1 * c2 * s3;
  out.z = c1 * c2 * s3 - s1 * s2 * c3;
  out.w = c1 * c2 * c3 + s1 * s2 * s3;
  multiply(out, CAMERA_ALIGNMENT, out);
  const sine = Math.sin(-screenAngle * RAD / 2);
  const cosine = Math.cos(-screenAngle * RAD / 2);
  const qx = out.x, qy = out.y, qz = out.z, qw = out.w;
  out.x = qx * cosine + qy * sine;
  out.y = qy * cosine - qx * sine;
  out.z = qw * sine + qz * cosine;
  out.w = qw * cosine - qz * sine;
  return out;
}

export function forwardVector(q, out = {}) {
  out.x = -2 * (q.x * q.z + q.w * q.y);
  out.y = -2 * (q.y * q.z - q.w * q.x);
  out.z = 2 * (q.x * q.x + q.y * q.y) - 1;
  return out;
}

function copy(a, b) {
  a.x = b.x; a.y = b.y; a.z = b.z; a.w = b.w;
}

function yawPitch(yaw, pitch, out) {
  const sy = Math.sin(yaw / 2), cy = Math.cos(yaw / 2);
  const sp = Math.sin(pitch / 2), cp = Math.cos(pitch / 2);
  out.x = cy * sp; out.y = sy * cp; out.z = -sy * sp; out.w = cy * cp;
}

function smooth(current, target, fraction) {
  // Normalized shortest-path interpolation; the time constant is about 35 ms.
  const sign = current.x * target.x + current.y * target.y + current.z * target.z + current.w * target.w < 0 ? -1 : 1;
  const t = sign * fraction;
  current.x = current.x * (1 - fraction) + target.x * t;
  current.y = current.y * (1 - fraction) + target.y * t;
  current.z = current.z * (1 - fraction) + target.z * t;
  current.w = current.w * (1 - fraction) + target.w * t;
  const n = Math.hypot(current.x, current.y, current.z, current.w);
  current.x /= n; current.y /= n; current.z /= n; current.w /= n;
}

export function createOrientation() {
  const current = { x: 0, y: 0, z: 0, w: 1 };
  const target = { ...current };
  const raw = { ...current };
  const recenter = { ...current };
  const forward = { x: 0, y: 0, z: -1 };
  let sensor = null;
  let listening = false;
  let mode = 'waiting';
  let calibrated = false;
  let deadline = 0;
  let yaw = 0, pitch = 0;

  function receive(event) {
    if ([event.alpha, event.beta, event.gamma].every(Number.isFinite)) {
      sensor = event;
    }
  }

  async function requestPermission() {
    try {
      const OrientationEvent = window.DeviceOrientationEvent;
      if (!OrientationEvent) return false;
      if (typeof OrientationEvent.requestPermission === 'function') {
        // Called synchronously from the start gesture before the first await.
        if (await OrientationEvent.requestPermission() !== 'granted') return false;
      }
      if (!listening) {
        window.addEventListener('deviceorientation', receive, { passive: true });
        listening = true;
      }
      return true;
    } catch {
      return false;
    }
  }

  function beginMatch() {
    mode = 'waiting';
    calibrated = false;
    deadline = performance.now() + 1500;
    yaw = pitch = 0;
    yawPitch(yaw, pitch, current);
    copy(target, current);
  }

  function look(yawRad, pitchRad) {
    mode = 'manual';
    yaw = yawRad;
    pitch = Math.max(-Math.PI / 2 + 0.02, Math.min(Math.PI / 2 - 0.02, pitchRad));
    yawPitch(yaw, pitch, target);
    copy(current, target);
  }

  function drag(dx, dy) {
    if (mode !== 'manual') return;
    look(yaw - dx * 0.0035, pitch - dy * 0.0035);
  }

  /** iPhone mo tu man hinh chinh: co ban iOS cu bao may dung doc du dang nam ngang, khi do nhin trong luc xem canh nao o tren */
  function gocMan() {
    const angle = window.screen.orientation?.angle ?? window.orientation ?? 0;
    if (window.navigator?.standalone !== true || angle % 180 || !(window.innerWidth > window.innerHeight)) return angle;
    return -Math.cos(sensor.beta * Math.PI / 180) * Math.sin(sensor.gamma * Math.PI / 180) > 0 ? 90 : 270;
  }

  function update(dt) {
    if (mode === 'waiting') {
      if (sensor) mode = 'sensor';
      else if (performance.now() >= deadline) mode = 'manual';
    }
    if (mode === 'sensor') {
      orientationQuaternion(sensor.alpha, sensor.beta, sensor.gamma, gocMan(), raw);
      if (!calibrated) {
        forwardVector(raw, forward);
        const heading = Math.atan2(-forward.x, -forward.z);
        yawPitch(-heading, 0, recenter);
        multiply(recenter, raw, target);
        copy(current, target);
        calibrated = true;
      } else {
        multiply(recenter, raw, target);
      }
    }
    smooth(current, target, 1 - Math.exp(-dt / 0.035));
    return current;
  }

  return { requestPermission, beginMatch, look, drag, update, get mode() { return mode; } };
}
