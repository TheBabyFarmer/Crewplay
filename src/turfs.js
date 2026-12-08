// The cities ("turfs") Crewplay runs in. Every crew belongs to one turf, and its
// games open at Monday 6am on that turf's clock. Players can only join crews in
// their own turf, so each turf can have its own city leaderboard later.
//
// Adding a turf: add it here AND to the turf list in database.rules.json.
// `tz` is the official timezone name (Townsville shares Brisbane's: AEST, no daylight saving).
export const TURFS = {
  townsville: { name: 'Townsville', tz: 'Australia/Brisbane' },
};
export const DEFAULT_TURF = 'townsville';
