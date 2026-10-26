## verdict

- Resolved — compact face visibility: refreshed compact-390.png shows cat, rabbit and dog faces above the foreground desk/monitor layers. Room/name labels now sit below the stations and no longer overlap the faces.
- Resolved — critical mobile typography: refreshed detail-390.png and detail-768.png show visibly larger task/place/state text with intact wrapping. Source confirms task 14px, location/state 13px and override specificity that remains effective below 350px.
- Resolved — navigation state: both refreshed detail captures highlight 직원, while compact-390.png highlights 오피스. Source now derives the two active states from mode.
- Resolved — state headline: source now prioritizes empty and disconnected messages, then derives active count from the fixture instead of a literal 3. The default compact capture remains consistent at 3 active employees. The supplied recaptures show the default state; disconnected/empty interaction assertions remain part of the parent runtime checks.

## remaining

Clear for the four scored material fixes. No fix-induced regression is visible in the three refreshed captures. This ship verdict covers these scored corrections on the explicitly synthetic mobile asset-composition proof only; it does not approve production observer integration, full connected-office fidelity or actual-phone performance.

disposition: ship
