# ROOM 404 — plan

First-person horror mystery in the browser. Babylon.js, no install, playable with keyboard and mouse,
touch, or a gamepad.

## The idea in one line

You move into Flat 404. The last owner never left, and her computer still holds a promise she made:
*show Haziq's portfolio to someone who can hire him.* You are that someone.

The portfolio is therefore part of the plot. It is the ghost's unfinished business, and sending it to
your phone is one of the things that lets her rest.

## Story (spoilers)

- **Noor Javed**, 27, photographer. Lived alone in Flat 404, Gulmohar Heights, with a ginger cat, Mango.
- After a long, hidden depression she took her own life on **14 March**, three years ago, during a
  night-long power cut. The game never shows or describes how.
- **Mr. Baig**, the landlord, wanted to keep renting the flat. He took down her nameplate, sealed her
  darkroom behind a cabinet, and returned her sister's letters marked *no such tenant*.
- Her sister **Zara** still thinks Noor moved away and stopped answering. To the world Noor is a 404:
  *not found*.
- Her friend **Haziq** built the OS on her old CRT. She promised to pass his portfolio on. The email is
  still in Drafts.
- She is not evil. She stays because two promises were not kept: the letter to Zara and the portfolio.

### Handling the subject

Content note before play. No method, no body, no blame placed on one person, no suggestion that death
solved anything. People who loved her are present in every document. Support link on the title screen,
in the pause menu and after the ending.

## Structure

| Act | Player goal | How it advances |
|---|---|---|
| 0 Arrival | Get the lights on | Find the breaker in the utility room (teaches move, look, light, interact) |
| 1 Investigate | Learn who lived here and what happened | Find evidence, log in to the CRT, find the sealed darkroom |
| 2 Understand | Fill in the case statement on the phone | Five blanks. Words unlock from evidence. Correct = the lights die and she shows herself |
| 3 Pack | Seven things, including the portfolio | Backpack, wallet, charger, camera, letter to Zara, Zara's letters, portfolio → phone |
| 4 Escape | Any one of three routes | Each has its own items and hands-on task |
| 5 Ending | Leave | Route-specific text, then the real portfolio with a QR code |

### Evidence

Mail pile · calendar · newspaper clipping · painter's invoice · answering machine · framed first photo
(password hint) · CRT diary · CRT drafts · CRT gallery · darkroom letter. Optional: stopped clock,
bathroom mirror, nameplate, Recycle Bin.

### Escape routes

| Route | Tasks |
|---|---|
| **A. Front door** | Melt the key out of the ice (matches → stove) · screwdriver · take the spring from the stopped clock · rebuild the lock (pin mini-game) |
| **B. Fire escape** | Padlock code (Zara's birthday, 1709) · oil the ladder latch · fit the wrench · crank the ladder down |
| **C. Service lift** | Pry the boards (crowbar) · take the fuse from the darkroom enlarger · fit it and solve the breaker switches · call the lift and hold out until it arrives |

No soft-locks: items are never consumed before they are used and every route stays open at all times.
`tests/logic.test.mjs` searches the item graph to prove each route is reachable.

## Map (metres, 1 unit = 1 m)

```
z 9.3 +------------+--------+----------+
      |  BEDROOM   |  BATH  | DARKROOM |     loops: living-kitchen-hall
      |            =        | (sealed) |            bedroom-bath-hall
z 5.7 +---==-------+--==----+--==------+---+
      |  HALL                              = front door
z 4.2 +--------==--------+--==----+--------+
      |  LIVING / CRT    =  KITCHEN = UTIL |
z 0   +---------==-------+--------+--------+
               BALCONY  (fire escape)
      x 0               6        9.4      12
```

Two loops, so a player being followed always has a way round.

## Systems

- **Phone = HUD.** Torch, battery, evidence, case statement, bag, tasks, received files.
- **Battery** links everything: the torch drains it, the torch pushes the ghost back, and the portfolio
  transfer needs charge. The UPS under the desk recharges it.
- **Ghost.** Act 1 is scripted glimpses, never a threat. After the reveal she appears in another room and
  walks toward you by doorway. Hold the torch on her to send her away. If she reaches you, you wake in the
  bedroom having lost some battery and nothing else. "Story" mode turns the chase off.
- **CRT.** Real DOM desktop (LumenOS 98): portfolio, mail, diary, gallery, browser, messenger, music,
  minesweeper, terminal, recycle bin, PhoneLink.
- **Real portfolio.** All personal data is in `src/config/portfolio.js`. It feeds the CRT, the in-game phone and
  a plain `portfolio.html` page that works without WebGL.

## Look and sound

Faded green jasmine wallpaper, dark wainscot, tungsten lamps, blue rain light, one red room. Baked
ambient occlusion so furniture sits in the room on every device; shadows, bloom and grain only
where the GPU can afford them. Everything audible is synthesised with Web Audio and captioned.

## Devices

| | Move | Look | Interact |
|---|---|---|---|
| Desktop | WASD / arrows | Mouse (pointer lock, or drag) | E / click |
| Touch | Left thumb stick | Drag anywhere else | Tap the object, or the hand button |
| Gamepad | Left stick | Right stick | A (a cursor appears inside the CRT and menus) |

Quality starts from a device guess, then resolution adapts to the measured frame rate.
