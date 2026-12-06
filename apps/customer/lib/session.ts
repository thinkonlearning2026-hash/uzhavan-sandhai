// In-memory, per app launch: whether the customer has already been through
// the "pick a category" opening screen this time the app was opened.
// Deliberately not persisted — the opening screen shows on every fresh launch.
let welcomed = false;

export function hasSeenWelcome() {
  return welcomed;
}

export function markWelcomeSeen() {
  welcomed = true;
}
