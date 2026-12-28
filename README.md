# Crater Clash

A turn-based 2D artillery game for **2–8 players** that runs in the browser. Pick your fighters, split them into teams and blow up the landscape until one team is left standing. It's an original game in the classic artillery genre made popular by games like *Worms 2*.

![genre: artillery](https://img.shields.io/badge/genre-artillery-orange) ![no build step](https://img.shields.io/badge/build-none-brightgreen)

## How to run

There's nothing to install. Open `index.html` in any modern browser (Chrome, Firefox, Edge, Safari). It works on desktop, phones and tablets.

You can also serve it locally if you like:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Main menu

| Setting | Options |
|---|---|
| Characters | 2 to 8 |
| Each character | name, **Human** or **CPU**, one of 4 teams (Red, Blue, Purple, Orange) |
| Turn time | 15–120 seconds |
| Health | 25–300 HP per character |
| CPU skill | Easy / Normal / Hard (how accurately CPU players aim) |
| Map size | Small (1600×900), Medium (2400×1100) or Large (3200×1300) |
| Mines | None, A few or Lots (scattered around the map at the start) |
| Crates | None, Normal (supply drop every 3 turns) or Lots (every 2 turns) |
| Arsenal | What every team starts with (see Arsenals below): **Survival**, **Basic**, **Normal**, **Standard** (default) or **Unlimited** |
| Weapon settings | Damage, blast radius and starting ammo for every weapon (see below) |
| Friendly fire | On (default: anyone can be hurt, including yourself) or Off (teammates and yourself are safe) |
| Theme | Random, Grassy land, Sand, Winter, Volcanic or City (mixed) |
| Weather | Clear skies, Sometimes stormy or Often stormy (see Weather) |
| Crate labels | Hidden (surprise) or show what's inside each crate as small text above it |

You need at least two different teams to start. The menu remembers your setup.

## Arsenals

| Arsenal | Starting weapons |
|---|---|
| **Survival** | Only the Boomerang, Baseball Bat and Desert Eagle (unlimited) plus the basic tools: Ninja Rope, Parachute ×3, Drill, Pickaxe and Rest & Heal ×2, and also the Slingshot ×2 and 2 Supply Calls |
| **Basic** | Every basic weapon plus the Desert Eagle, all unlimited, plus the basic tools, Slingshot ×2 and 2 Supply Calls (everything Survival has) |
| **Normal** | Basic weapons and Survival's weapons unlimited, every other rare weapon ×2, every epic weapon ×1, all tools (2 Supply Calls); no legendary weapons |
| **Standard** | The usual amounts: at least one of every weapon (Weapon settings can change them) |
| **Unlimited** | Everything, unlimited |

The arsenal only decides what every team **starts** with. Crates, airdrops and Supply Calls are the same in every mode, so you can still find every weapon – rare, epic and legendary – in crates.

Weapons you don't have stay hidden until you pick some up. A monster alien blob always has its own four weapons, whatever the arsenal.

## Monster alien blob

Click the 👾 button next to a player in the menu to turn them into a **monster alien blob** (human or CPU):

* A huge wobbly green blob with three eyes and antennae – 80 px radius (8× a normal character) with **1000 health**
* Knockback resistance about 50%: blasts push it only half as far, and it's far too heavy for the tornado, the magnet grenade or the vacuum robot
* A swarm of hits in quick succession counts for less (it soaks up bursts), so lots of tiny fragments don't melt it
* When it dies it doesn't leave a grave: it melts into a big heap of green toxic mass – toxic sludge, green flames and a stink cloud – that hurts anyone nearby
* It can't drown: in the sea it wades and paddles along – but past the left and right edges of the map the sea is bottomless, and a monster blasted out there sinks and drowns
* It sets off mines it rolls up to (they notice its whole huge body, not just its middle)
* It moves at 20% speed (a bit faster in water) and can only do tiny hops (`Enter` / `Backspace`, also from the water); it can't use ladders, ropes or any tools
* It only has four weapons, all unlimited: 🟢 Slime Bazooka, 💩 Stinky Poop, 👽 Alien Blaster and 🌀 Teleport

## Rules

* Every match gets a randomly generated, fully destructible map with hills, caves, floating islands and sometimes a water channel. Characters spawn at random spots.
* The game is **turn-based**. Teams take turns in rotation, and inside a team the characters take turns too. Only one character acts at a time.
* Each turn has a time limit. You can move around, but you can **attack only once**. After the attack you get 3 seconds to retreat, then the next player's turn starts.
* With **friendly fire on** (the default), every blast hurts everyone in range, including yourself. Turn it off and characters on the same team can't hurt each other and you can't hurt yourself (explosions still destroy the ground under anyone).
* A character who is knocked out goes off with a small explosion a moment later, which can hurt anyone standing next to them.
* Falling into the water knocks a character out instantly.
* **Fall damage:** a drop of more than about 100 pixels hurts, and higher falls hurt more. This also counts when an explosion throws you or you let go of the rope too high.
* The **rope, jetpack, parachute, drill and pickaxe** are tools. Using them doesn't use up your attack, so you can dig or swing into position and then still shoot.
* When every human player is out and only CPU players are left, a **Skip to end** button appears. It fast-forwards the rest of the match silently and shows the winner.
* Wind changes every turn and pushes everything that flies without bouncing: the bazooka, drilling rocket, Nuka Bomb, and air strike and napalm canisters. Grenades aren't affected.
* Mines go off about a second after an enemy gets close, and straight away when anything hits them: an explosion, a bullet, a flame or a projectile. Mines that were on the map from the start hurt everyone. Mines laid by a team only react to (and hurt) the other teams. Explosions set off nearby mines.
* The **last team with living characters wins**.

## Map themes

Every map is generated randomly. The theme changes both the look and the shape of the land:

| Theme | Land | Extras |
|---|---|---|
| Grassy land | Rolling hills, caves and floating islands | |
| Sand | Smooth, low dunes with few caves | |
| Winter | Tall snowy ridges | Falling snow |
| Volcanic | Jagged basalt peaks with lots of caves and a glowing crust | Lava instead of water, rising embers |
| City (mixed) | Indestructible concrete and steel buildings, loose blocks and girders on top of normal grass and soil, which can still be blown up. Dig or blast away more than half of the ground under a building and it collapses into chunks of concrete (or steel) that fall (a few damage to anyone underneath, who is also dazed for a turn) and stay on the map as ordinary, destructible rubble | A skyline in the background, wind-blown leaves |

Leaves (grassy land, city), sand (desert), snow (winter) and embers (volcanic) blow across the screen with the wind, so you can see how strong it is; the clouds move with it too.

## Barrels

Red **fire barrels** and green **toxic barrels** are scattered around every map. They can't be opened. Hit one with anything (a blast, a bullet, a flame, a projectile, a tornado) and it explodes and sprays burning fuel or toxic sludge around it.

## Weapon categories

Weapons are grouped by how strong and how easy to get they are, and inside each category similar things sit together (thin dividers in the weapon bar separate the families):

| Category | What belongs there | Families (in bar order) |
|---|---|---|
| **Basic** | Everyday weapons: always available or plentiful, simple to use | Bazooka, Grenade · Shotgun, MP5 · Baseball Bat, Boomerang · Dynamite, Mine |
| **Rare** | Stronger or trickier weapons with a few uses each | Stinky Poop, Cluster Bomb, Drilling Rocket, Lava Boulder · Flashbang, Smoke, Gas (tactical grenades) · Desert Eagle, Sniper Rifle, Musket, Flamethrower · Claymore, Mine Mouse (traps) |
| **Epic** | Big area damage, strikes from the sky and remote-controlled gadgets | Slime Bazooka, Pirate Cannon, Magnet Grenade · Gatling Gun · Air Strike, Zeppelin Strike, Napalm Strike, Lava Anvil, Kamikaze Plane · Drone, Vacuum Robot, Robo Dozer, Frog Clone Bomb · Toxic Leaking Barrel, Tornado |
| **Legendary** | Game changers, only from steel and alien crates | Armageddon Strike, Nuka Bomb, Tsar Bomb · Plasma Frag Grenade, Plasma Gatling, Alien Bomber Drone, Star Cannon, Alien Blaster |
| **Tools & items** | Moving, digging, protection and support | Ninja Rope, Jetpack, Slingshot, Parachute, Teleport · Drill, Pickaxe · Concrete Block, Watchtower, Anti-Nuke Bunker, Hazmat Suit · Supply Call, Rest & Heal |

On desktop the weapon bar shows one category at a time with tabs to switch (it follows the weapon you pick by key), and the **☰ All** tab opens a full-screen picker with every weapon by category (scrolls if needed; `Esc` closes it); on phones the picker lists them all by category; the Weapon settings table uses the same groups. A Supply Call brings something from Epic or Legendary.

## Weapon settings

The **Weapon settings** button in the menu opens a table of every weapon. You can change its damage, blast radius and how much ammo each team starts with (leave ammo empty for unlimited). Changed values are highlighted and remembered. **Reset all to defaults** undoes everything.

Tick **All weapons unlimited** at the top of that screen to give every team every weapon, the special crate weapons included, with unlimited ammo from the start. While it's on, wooden crates hand out health, power-ups and armor instead of ammo. Special weapons start at 1 each; change that here too.

## Weather

With **Weather** set to *Sometimes stormy* (default) or *Often stormy*, dark storm clouds now and then drift in. Each shows its kind and a countdown of turns (e.g. 💧 3); when it reaches zero, between turns, the storm breaks over the area below it (anything with a roof over its head is safe from the rain):

| Storm | What happens |
|---|---|
| 💧 Rain | Heavy rain: everyone it soaks gets wet ground for their next 2 turns: standing on a slope they slowly slide down it (and off edges). It also puts out fires |
| 🧪 Acid rain | Burns everyone in the open (toxic – a Hazmat suit protects) and eats small holes in the ground |
| 🔥 Fire rain | Burning drops fall and keep burning where they land |
| 🟢 Plasma rain | Small green plasma clusters rain down and explode |
| 📦 Crate rain | Twelve crates float down on parachutes |
| 💣 Mine rain | Twelve mines drop out of the sky |
| 🌪️ Tornado storm | The cloud spins down into a giant tornado, three times the size of a normal one |

When a storm forms (between turns) the camera shows it first. Storm clouds stay where they formed. Fire, plasma and acid storms are heavy too. *Clear skies* turns weather off.

## New special weapons

| Weapon | Category | What it does |
|---|---|---|
| 💩 Stinky Poop | Rare | A big irregular green mud ball, thrown much further than a grenade (charge it). It drops stinking lumps as it flies and splits into three pieces at the top of its arc; each lump and piece lands with a small toxic blast and a stink cloud, and the pieces burst into irradiated green clusters, each with its own stink cloud (the gas hurts at the end of your turn; a Hazmat suit protects) |
| 🟢 Slime Bazooka | Epic | A slimy rocket (charge it, wind matters): big toxic blast (radius 75), 5 green clusters and a splash of toxic green mud that burns anyone standing in it |
| ⚫ Musket | Rare | An old flintlock you charge like the cannon. It fires 9 small black lead pellets in a shotgun-like spread, each flying on its own arc (7 damage per pellet that hits). Pellets that land keep rolling along the ground for up to 4 s – downhill they pick up speed – and sting anyone they roll into (3 damage). Pellets burst crates and set off mines |
| 🏴‍☠️ Pirate Cannon | Epic | A cannon on a wooden carriage fires a heavy iron ball (charge it like the bazooka). Huge blast where it lands (70 damage, radius 55), then the ball keeps rolling: a flat shot keeps most of its speed, a steep one hardly any, and slopes speed it up or slow it down. It runs over everyone in its way (up to 35 damage and a big shove, more the faster it rolls), smashes crates and sets off mines, bounces off walls and falls off edges, then crumbles when it stops |
| 🧹 Vacuum Robot | Epic | A flying robot vacuum you steer with ←/→ for 10 s, with a loose hose hanging down. FIRE switches between **suck** (green nozzle): everything within 170 px of the nozzle is pulled in, harder the closer it is; mines and barrels get swallowed and characters get stuck to the nozzle and carried along, and **blow** (red nozzle): everything within 190 px of the nozzle is blown away and whatever it swallowed shoots back out. Any crate the robot or its nozzle touches is opened for you, just as if you'd walked into it. When time is up it lets everything go and pops (small blast) |
| 🎈 Zeppelin Strike | Epic | Click a target: a slow zeppelin drifts over it and drops 7 bazooka-sized bombs (55 damage, radius 50) in an even row about 40 px apart, centred on the target. The camera watches the target area |
| ☄️ Armageddon Strike | Legendary | Click a target: a bomber flies over and drops 100 cluster grenades (each bursting into 3 bomblets) and 3 Nuka Bombs within 200 px of it. The camera watches the target area |
| 🛩️ Kamikaze Plane | Epic | Pull it back in the slingshot (drag your character, or aim and hold Space) and let go. The plane flies like a thrown stone; the first hit drops 5 dynamites, and a shallow hit bounces it on for 1–2 more hits that drop 2–3 more each. A steep hit crashes it. The dynamites go off after 2–5 s |
| 🛢️ Toxic Leaking Barrel | Epic | Press FIRE to set a leaking green barrel down right next to you; toxic sludge pours out of its far side – away from you – for 10 s, falls and runs downhill. Anyone standing in it takes toxic damage (a Hazmat suit protects). A blast next to the barrel bursts it in a big splash. If the ground under it is blown away it falls |
| 🔋 Plasma Gatling | Legendary (alien crates) | A thin white aiming laser shows exactly where it will fire. 100 green lasers with a 3° spread that cross the whole map, straight through rock and everyone in the way (1 damage each), burning a thin tunnel through all the ground they cross – together they cut a wedge right through hills. Only bunkers stop them (and the indestructible city buildings aren't burned) |
| 🛰️ Alien Bomber Drone | Legendary (alien crates) | Flies and steers like the Drone. Press FIRE in flight and it drops a big green plasma bomb every 0.2 s; each bursts into 5 small green clusters |

## Crates

* Crates lie around the map at the start, and supply drops parachute in more every few turns (each drop: 40% wooden, 22% toolbox, 26% steel, 12% alien).
* Walk into a crate to open it. Your robots collect crates for you too: a Drone, Alien Bomber Drone, Vacuum Robot, Robo Dozer, Mine Mouse or Frog (big or baby – frogs even snatch a crate they hop over) opens any crate it touches for the player who sent it.
* Everything destructive destroys crates instead: a crate reached by any explosion, a bullet or laser, fire (flamethrower, napalm, burning drops), acid rain or toxic sludge – or hit by a projectile – bursts with a small blast and sprays 10–20 pieces of shrapnel in every direction, like shotgun pellets. Bullets stop at crates. Steel crates also spray burning fuel all around when they burst, and alien crates go off like a plasma frag grenade.
* Crates come in grades, by the rarity of what's inside:

| Crate | Looks like | Holds | Already unlimited? |
|---|---|---|---|
| **Wooden** | Brown planks | A **rare** weapon (now and then a basic one) | +25 health |
| **Toolbox** | Red metal toolbox | A power-up – +35 health, ⚡ next attack +50%, or 🛡 armor – or a tool that isn't unlimited: Slingshot, Jetpack, Parachute, Teleport, Concrete Block ×3, Anti-Nuke Bunker, Watchtower, Hazmat Suit or Supply Call | +25 health |
| **Steel** | Grey riveted box with a gold star | An **epic** weapon | +50 health |
| **Alien** | Dark purple, glowing green alien face (the rarest) | A **legendary** weapon | +75 health |
| **Supply** | Gold box with a star (only from a Supply Call) | The epic or legendary weapon its label shows | +75 health |

* "Already unlimited": if the crate holds a weapon or tool your team already has unlimited, you get the health instead – the better the crate, the more health.
* Some weapons come more than one at a time (Desert Eagle, Sniper Rifle, Lava Anvil and Frog Clone Bomb ×2, Mines and Cluster Bombs ×2, Concrete Block ×3).

Some of the weapons you can find:

| Weapon | Per crate | What it does |
|---|---|---|
| ⚙️ Gatling Gun | 1 | 24 rapid bullets over about a second; you can keep aiming while it fires |
| 🎯 Sniper Rifle | 2 | Scoped aim with a laser sight and fine aiming; long range, high damage |
| 🦅 Desert Eagle | 2 | Single high-damage pistol shot with strong knockback |
| ☢️ Nuka Bomb | 1 | Launched like the bazooka; enormous blast (75 damage, very wide radius) |
| 💀 Tsar Bomb | 1 | Like the Nuka Bomb with twice the blast radius (250) |
| 🧲 Magnet Grenade | 1 | Big, heavy bouncing grenade with a 4 s timer. From the moment it's thrown it pulls in everything within 100 px (characters, crates, barrels, mines – but never the one who threw it) – the closer they are, the harder and faster the pull. Anything within 50 px snaps onto the magnet and rides along with it. When the timer runs out it implodes with a small blast (radius 40, 40 damage) |
| 🐸 Frog Clone Bomb | 2 | Big frog that hops forward (high hops) – press FIRE again to set it off early – turns at walls and explodes after 5 seconds or when it reaches an enemy. The blast releases 10 frog clones that hop around at random and go off after 1–3 seconds each |
| 🔥 Napalm Strike | 1 | Click a target; burning napalm sticks to the ground and hurts anyone standing in it |
| 🔨 Lava Anvil | 2 | Click a target; a red-hot anvil drops straight down, melts its way down through rock leaving fire along the shaft, and explodes at the bottom (or when it hits someone) |
| 🟢 Star Cannon | 1 | Fires a toxic green plasma ball (radius 25) straight along your aim: slow, no gravity, no wind. It eats through rock and zaps anyone it passes through 5 times a second. Press FIRE again while it flies to detonate it: the ball stops, swells until it fills the whole blast area and the whole screen goes white. When the light fades it goes off: a huge blast (radius 180), a gush of toxic plasma from the centre in every direction, fire across the area, a shower of 20 green cluster bomblets, and 25 small plasma balls shooting off in random directions. Each small ball bursts when it hits rock, a character, a crate or a mine and splits into 5 more green cluster bomblets. If you don't, it goes off by itself after 15 seconds |
| 👽 Alien Blaster | 1 | Fires 3 green bolts in a fan, 15° apart. Each flies straight through rock and characters, burning and zapping everyone it passes (25 each), leaves a trail of fire and toxic plasma, drops 3 small green frags every 0.2 s and ends in a fire-and-plasma blast |
| 🧱 Concrete Block | 3 | Click to place a slab of new ground; `R` rotates it. It's a tool, so it doesn't use up your attack |

## Controls (human players)

| Key | Action |
|---|---|
| `←` `→` (or `A` `D`) | Walk / turn around |
| `↑` `↓` (or `W` `S`) | Aim |
| `Space` | Hold to charge power, release to fire (instant for Shotgun and Dynamite) |
| `Enter` | Jump forward |
| `Backspace` | Backflip (high jump) |
| `1`–`9`, `0`, `T`, `K`, `Tab`, or click the weapon bar | Pick a weapon |
| Mouse click | Pick the target for Air Strike or Teleport |
| Drag the map | Look around |
| Mouse wheel or `+` / `−` | Zoom |
| `C` | Re-centre the camera |
| `F` | Grenade / Cluster Bomb timer: 1–5 seconds |
| `R` | Rotate the Concrete Block |
| `Esc` / `P` | Pause |
| `M` | Mute sound |

Several human players share one keyboard (hot-seat).

**Ninja Rope:** aim and press `Space` to shoot the rope. Once the rope is pulled tight it holds you on a circle round the point it's stuck to: `←` `→` pump the swing hard enough to loop right over the top, and hitting a wall bounces you straight back at the same speed instead of stopping you. Pressing the arrow pointing away from a wall you're touching kicks you off it hard. It sticks to any ground within reach. Swing with `←` `→`, climb up or down with `↑` `↓`, and let go with `Space` or `Enter`. You get 6 rope shots per turn, and using the rope doesn't use up your attack, so you can swing into position and then fire.

## Phones and tablets

* On-screen controls appear on touch screens. The left pad walks (◀ ▶) and aims (▲ ▼). On the right, hold **FIRE** to charge and let go to shoot, plus **JUMP** and **↶** (backflip).
* Pick weapons from the scrollable bar at the bottom.
* Drag one finger to look around and pinch to zoom.
* For Air Strike and Teleport, tap the spot on the map.
* The weapon button at the right edge (above JUMP and FIRE) shows your current weapon and opens a picker with every weapon, grouped into Weapons, Tools and Special. The ⏱ button sets the grenade timer and ↻ rotates the Concrete Block. Special weapons from crates appear in the weapon bar once found.
* The game switches to fullscreen when a match starts, where the browser allows it. Landscape works best; in portrait a small hint suggests rotating.
* **❚❚** (top left) pauses the game. The pause menu has a fullscreen toggle.

## Weapons and tools

| # | Weapon | Ammo | Notes |
|---|---|---|---|
| 1 | Bazooka | ∞ | Explodes on impact with a big knockback, affected by wind |
| 2 | Grenade | ∞ | Bounces, explodes with a big knockback when its timer runs out (1–5 s, set with `F`) |
| 3 | Cluster Bomb | 3 | Like the grenade, then bursts into 6 bomblets |
| V | Drilling Rocket | 2 | Fired like the bazooka (wind pushes it). When it hits rock it bores a very wide tunnel in the same direction for up to 3 seconds, then explodes with a big blast (radius 64). If it breaks out of the rock into open air first, it explodes right there |
| — | Robo Dozer | 1 | A big bulldozer that sets off the way you face. Steer it with ←/→ like the drone, but it can't fly: it drives along the ground, or digs a tunnel twice the size of the pickaxe's through rock, pushing characters aside. After 8 seconds, or when you press FIRE again, it stops, drops 3 mini dynamites and blows up |
| Q | Tornado | 1 | Sets off a tornado that travels along the ground the way you face (turning back at steep walls) and grows to a radius of 60. Characters, mines and crates that get close are sucked in and spun up to the top. Characters are thrown out in a random direction (10 damage) and always take fall damage when they land; crates burst and mines explode at the top. It dies out after 8 seconds |
| N | Drone | 2 | Launches along your aim and flies forward; steer it with ←/→ for its flight time (1–8 s, 5 s by default; change it with F or the ⏱ button), then its motor cuts out and it drops. Explodes on contact and scatters 10 cluster bomblets |
| Z | Plasma Frag Grenade | 2 | Bouncy grenade (timer 1–5 s). When it goes off, 10 big green plasma frags fly out; each bursts on impact and splits into 5 green cluster bomblets, and each of those splits once more into 3 tiny ones |
| H | Lava Boulder | 2 | Hold to charge the throw. The glowing boulder explodes (radius 50) every time it hits the ground, a character or a crate, sets fire all around, and bounces on – 6 times in all |
| L | Smoke Grenade | 2 | No damage, no crater. Makes a smoke cloud of radius 100 that stays for the rest of the game. Characters inside it are invisible to the other teams (and the CPU can't target them). Anyone standing in the smoke without a Hazmat suit is dazed (wobbly aim, washed-out view) for as long as they stay in it; stepping out clears it |
| E | Boomerang | 2 | Hold to charge the throw. It flies out, curves back to you and can be caught. Anyone it passes through takes 20 damage and is knocked a long way |
| Y | Mine Mouse | 1 | Scurries along the ground for 6.5 seconds. From 1.5 s on it lays one of your mines every 0.5 s, then it bursts with 35 pellets in every direction |
| O | Flashbang | 2 | Bouncy grenade (timer 1–5 s). A huge white flash and a strong shove (harder the closer you are), no damage and no crater. Everyone within its radius (160) is dazed on their next turn: their screen keeps washing out white and their aim drifts up and down by itself |
| I | H&K MP5 | 2 | Laser sight: a red line, and a red dot on whatever it points at within 300. Each press fires a 3-round burst (5 damage per round); 4 bursts per turn, and you can move between them |
| — | Claymore | 2 | Planted facing the way you look. Goes off the instant an enemy touches it, with a blast and a fan of shrapnel thrown forward |
| — | Gas Grenade | 2 | Bouncy grenade (timer 1–5 s). Leaves a big green toxic gas cloud (radius 135) that lasts 5 s. Breathing it doesn't hurt straight away: everyone who was in it loses 25 health at the end of the thrower's turn (a Hazmat suit protects) |
| 4 | Shotgun | ∞ | 6 spreading pellets per shot, **two shots per turn**; you can move between them |
| G | Flamethrower | 3 | Sprays fire for 1.5 s and pushes targets back a little; you can keep aiming while it burns. Some flames stick and keep burning |
| B | Baseball Bat | 2 | Hits someone right next to you for 30 damage and sends them flying |
| 5 | Dynamite | 2 | Dropped at your feet; big blast (50 damage, wide radius) after 5 seconds |
| 6 | Mine | 3 | Drops a proximity mine (only enemies set it off) |
| 7 | Air Strike | 1 | Click or tap a target, 5 missiles rain down |
| 8 | Ninja Rope | ∞ | Tool: swing around the map |
| — | Slingshot | 2 | Tool: a big red Y appears next to you. Drag your character back like a catapult (or aim and hold Space) and let go: you fly the opposite way, further the more you pulled. No fall damage, and it doesn't use your attack |
| — | Supply Call | 0 | Item from steel crates: click a spot and a gold parachute crate holding a specific epic or legendary weapon lands there (its label shows which) |
| J | Jetpack | 2 | Tool: press Space to put it on, ↑ to fly, ←/→ to steer; 6 s of fuel. Pressing Space again or picking another weapon takes it off, and the controls go back to normal |
| U | Parachute | 3 | Tool: keep it selected and it opens by itself when you fall; no fall damage while it's open; ←/→ steer |
| 9 | Drill | ∞ | Tool: hold FIRE/Space to dig straight down (5 s per turn) |
| 0 | Pickaxe | ∞ | Tool: hold FIRE/Space to tunnel in the aim direction (5 s per turn) |
| T | Teleport | 2 | Click or tap any open spot to move there (no fall damage when you drop in) |
| K | Rest & Heal | ∞ | Ends your turn: +50 health (up to your starting health) and 20% less damage taken for the next 3 rounds (🩹 by your name) |
| — | Anti-Nuke Bunker | 1 | Tool: click anywhere to build a huge concrete bunker – green cupolas, barbed wire, a room inside with stairs, a ladder up to a roof hatch, and tunnel openings at both bottom corners. It can go over anything except a character (mines and crates under it are crushed). Nothing can destroy it, and anyone inside the room is safe from every blast that goes off outside. Doesn't use your attack |
| — | Watchtower | 1 | Tool: click where to build it – a tall stone tower stands on the ground below. Walk in through the doors at the bottom and climb its ladder with ↑/↓ (on a ladder ↑/↓ climb instead of aiming; ←/→ step off; if you drop into the hatch you grab the ladder). Under the roof is a small room that shelters you from blasts outside, like the bunker; through the roof hatch you get onto the roof, where the battlements keep you from walking off and you can shoot with a great view. Nothing can destroy it. Doesn't use your attack |
| — | Hazmat Suit | 1 | Tool: press Space to put it on or take it off (free after the first time). While worn you take no toxic, plasma or fire damage, but on your turn you only see the battlefield through the two lenses of a gas mask |

Tools don't use up your attack. The drill and pickaxe also do 15 damage to a character they dig into, and they set off mines in their way.

Ammo is shared by the whole team.

## CPU players

Every CPU turn goes in three steps:

1. **Crates first** – it collects the crates close by (walking, hopping, or drilling down into a hollow), so it can use what's inside.
2. **Get closer** – if no enemy is in a good firing position, it moves: swings across on the **Ninja Rope**, digs through walls with the **Pickaxe**, drills down with the **Drill** to enemies below it, or walks (jumping over bumps, digging when it's stuck).
3. **Choose a weapon and fire.**

CPU characters know every weapon in the game and how to use it:

* **Anything that flies** (bazookas, grenades and their cousins, the cannon, musket, boulder, poop, kamikaze plane…): they run the real game physics for hundreds of possible shots – terrain, wind, bounces, timers and other characters included – and score where each one lands, counting the weapon's extras (clusters, gas, fire, mud, frags).
* **Guns** need a clear line to the target; the **Plasma Gatling** and **Alien Blaster** go through rock, so they line up everyone along the beam.
* **Air strikes** (Air Strike, Napalm, Lava Anvil, Zeppelin, Armageddon) go to enemies under open sky – and only where the blast won't reach the CPU's own team.
* **Robots and walkers**: drones home in (the Alien Bomber hovers over its target and bombs it, never above its own pilot), the Vacuum Robot grabs someone and dumps them in the sea off the edge of the map, and the dozer, frog, mine mouse, tornado and leaking barrel are sent at enemies on the same level.
* **Up close**: bat, flamethrower and boomerang – a CPU that only has those keeps walking towards you.
* **Tools**: they use the rope, pickaxe and drill to get about (see above), open a parachute when falling fast, put the Hazmat suit on in gas or toxic sludge, wall themselves off with a Concrete Block when hurt, teleport away when badly hurt with an enemy next to them, teleport or slingshot across big maps, call in Supply crates and Rest & Heal when there's nothing to shoot.
* After attacking they walk away from their own tornado, mice, mines, fire and gas, and they never fire something whose blast would reach them.

The **difficulty** decides how well they aim and how sensibly they choose:

| Difficulty | Aiming | Choice of weapon |
|---|---|---|
| Easy | Big aiming errors (±9°, wobbly power, air strikes up to 80 px off), coarser planning | Picks its best option only about half the time; otherwise a worse one, and often just anything it has, fired roughly at someone |
| Normal | Small errors (±3°) | Best option about 85% of the time, otherwise one of the next best |
| Hard | Almost perfect | Always the best option |

## Project structure

```
index.html        menu + game screen
css/style.css     styling
js/config.js      constants, teams, weapons, themes
js/terrain.js     destructible terrain generation and rendering
js/entities.js    characters and projectile physics (shared with the AI)
js/ai.js          CPU player
js/audio.js       procedural sound effects (Web Audio)
js/game.js        turn logic, physics, rope, mines, camera, input and rendering
js/touch.js       on-screen touch controls and fullscreen
js/menu.js        main menu, weapon bar and overlays
```

Everything is plain JavaScript with no dependencies. All graphics and sounds are generated in code, so there are no asset files.
