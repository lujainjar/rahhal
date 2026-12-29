# Live like a local: Amman — gameplay detail update

Updated in this sprint:
- Added the Run toggle to the main game controls and matched the help text. The city movement code uses the existing run animation and a faster movement speed when Run is toggled or Shift is held.
- Added a parked yellow Amman-style taxi beside Abu Laith's meeting area, with taxi roof sign, wheels, windows and plate detail.
- Added a small football scene near Kareem's mission with three kid characters and a visible ball. Choosing the gentle pass option animates the ball toward the kids.
- Renamed Yazan's coffee shop to VLK Coffee (ڤي إل كيه للقهوة), with its own dark-and-brass visual identity. Yazan remains the owner and the mission dialogue is unchanged.
- Improved shop interiors with tiled flooring, warmer lighting, shelves, product displays, a drinks fridge, counter details and VLK takeaway cups. The mini-market includes small labels for Jordanian brands (Hammoudeh, Nabil, Siniora and Al Kasih); these are text labels, not copied logos.

Validation:
- JavaScript syntax checked with `node --check` for the edited JS files.
- JSON content files parsed successfully.
- A full Vite build was not run because `node_modules` is not present in this workspace.
