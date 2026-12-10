// The physics behind the ribbon and everything that hangs: one damped spring,
// stepped by hand. A pendulum that has been nudged is the same thing with an
// angle for its position, so ornaments use it too. Pure functions, no clock of
// their own: the caller owns the frame loop.

// One step of a spring pulling `x` towards `target`. Semi-implicit Euler
// (velocity first, then position), which stays stable at frame-sized steps.
// A long frame (a tab coming back) is cut into small steps so nothing blows up.
export function stepSpring(state, target, { stiffness = 170, damping = 14, mass = 1 } = {}, dt) {
  let { x, v } = state
  let left = Math.min(Math.max(dt, 0), 0.1)
  while (left > 0) {
    const h = Math.min(left, 1 / 120)
    const a = (-stiffness * (x - target) - damping * v) / mass
    v += a * h
    x += v * h
    left -= h
  }
  return { x, v }
}

// Close enough to the target, and slow enough, to stop the loop.
export function settled(state, target, eps = 0.05) {
  return Math.abs(state.x - target) < eps && Math.abs(state.v) < eps * 10
}

// Elastic resistance for a drag: the further the pull, the less it gives, and
// it never passes `limit`. A pull of 0 gives 0; a small pull gives almost all
// of itself.
export function rubberBand(distance, limit) {
  if (distance <= 0 || limit <= 0) return 0
  return limit * (1 - 1 / (distance / limit + 1))
}
