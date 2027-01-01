# The board page

The page that `GrayFactory.Board` serves: React and TypeScript, built with Vite. [docs/board.md](../docs/board.md) tells
what the host accepts and what the address of the page may name. This file is a map of the code.

## The page

`index.html` loads `src/main.tsx`, which renders `App`. From top to bottom:

```
App
├─ header                      database path, time of the reading, Refresh, the gear of the settings, AgeLegend, NewYear
├─ Open tickets by role        RoleBox for each role
│  └─ TicketCard
├─ Tasks by state              the Graph button, TaskLanes
│  └─ TaskLane                 for each of the seven task states
│     └─ TaskCard
├─ TaskDetail                  the selected task
│  ├─ header, ReviewBar        ReviewBar: the owner accepts or returns the task
│  ├─ TaskContent              returns by the owner, description, task links
│  └─ TaskTickets              keeps the tree up with the board
│     └─ TicketTreeView        TreeTicketCard, TaskFolder, arrows
│        or TicketKanban       KanbanCard
├─ ScrollButtons               over the page
├─ AddressMiss                 the address names something the board does not have
├─ TicketWindow                TicketDialog, with Markdown for the ticket and the report
├─ VisualSettings              the window of the gear
└─ GraphWindow                 the window of the Graph button, with TaskGraph
```

`BalloonProvider` wraps all of it and draws the one balloon of the page: it quotes the words behind a link between
tickets, or shows the `BLOCKED` or `OUT_OF_SCOPE` section of a report.

The ticket window is a `<dialog>` opened with `showModal()`: the browser keeps the focus inside, closes the window by `Esc`
and gives the focus back. It lies above every `z-index`, and nothing outside it takes a click, so `App` holds its element,
and the balloon and `AddressMiss` are drawn inside it while it is open. `Esc` closes one layer at a time: a balloon or a
tooltip, the full screen of the window, the window, the review form, the full screen of the task. The windows of the
settings and of the graph are such layers too. On Android "back" closes
the balloon a finger has opened, the full screen of the window, the window, the form and the full screen of the task in the
same way, but not a tooltip or the balloon of a mouse. A balloon also goes with the full screen, with the selected task and
when the confirmation or the note form opens or closes. The balloon takes the key with `preventDefault`, or else the
browser would close the window as well; the task panel does not listen while a window is open.

Error boundaries stand around the whole page, each role box, each task column, the task panel, the tickets inside that
panel, the ticket window and the content of the balloon. A part that fails to render leaves the others on the screen. The
tickets of the panel have two: the outer one takes a tree that cannot be laid out, the inner one a card that cannot be drawn.

## Folders

| Path | Contents |
| --- | --- |
| `src/` | `App`, data types, rules, requests, and most hooks (`use*.ts`) |
| `src/components/` | React components, their stories, the calculations they need as `.ts` files, and `useTreeTouch`, the finger hook of the tree; `StoryTaskDetail.tsx` wraps the task panel for the stories |
| `src/new-year/` | The seasonal look of the page, see [New Year look](#new-year-look) |
| `src/layout/` | Layout of the ticket tree and routing of its arrows: functions without React |
| `src/markdown/` | Links and images inside ticket texts |
| `src/experiments/` | The visual settings: the window and the check box kept in a cookie |
| `src/task-graph/` | The task graph: what it is drawn from, the forces, the camera, the names, the painting, the mouse and the fingers |
| `demo/` | The public demo: `api.ts` in place of `src/api.ts`, the data, a check of the built demo |
| `.storybook/` | Storybook settings; the stories are next to the components |

`src/layout/ticketLayout.ts` lists the steps of the automatic layout; each step is in a file of its own:

| File in `src/layout/` | What it answers |
| --- | --- |
| `ticketLinks.ts` | Which links there are between the tickets, which of them repeat a path and are not drawn |
| `ranks.ts` | In which row a card stands, and whose branch it belongs to |
| `blocks.ts` | Which cards have the same links and stand as one block, and how their arrows share the way to it |
| `rowOrder.ts` | In which order the cards of a row stand |
| `fans.ts` | How many children of one parent wrap into a grid |
| `rowPlaces.ts` | Where the rows and their cards stand |
| `treeLines.ts`, `sideArcs.ts` | How the arrows go down the tree, and beside it |
| `picture.ts`, `linePath.ts` | What a laid out tree and the way of a line consist of |

What changes a picture afterwards: `cardDrags.ts` for the dragged cards, `straightTips.ts` for the ends of the arrows,
`allLinks.ts` for `Show all links`, `walk.ts` for the tickets of other tasks, `apart.ts` for their place beside a tree
entered by a double click, `regrow.ts` for a changed board.

`src/styles.css` holds the styles of the whole page. `src/sample.ts` holds sample data for the stories.

Code that has to find another part of the page looks for its `data-part` mark (`src/components/pageParts.ts`), not for a
class name. Only the temporary `doubleClickHint.ts` still goes by class names.

## Data and state

`src/api.ts` makes three requests: read the board, read the texts of a ticket, send the review of a task. A read is
abandoned after 20 seconds; sending a review has no time limit. `src/answers.ts` checks both read responses as they
arrive. It also reuses the previous object for every list of the board that has not changed, so that the tree is not
computed again. A task from a host without `returns` has an empty list of them. The types are in `src/model.ts`.

The browser gets the pictures kept in the runtime folder from `/api/runtime-file`: those in ticket texts
(`src/markdown/runtimeImageSrc.ts`) and those linked from the returns and descriptions of tasks (`src/descriptionLinks.ts`).

| State | Where it lives |
| --- | --- |
| The board, the last reading error | `useBoardPolling`, called by `App` |
| Selected task, the way back, the pointed ticket | `App`; the transitions are in `src/taskLinks.ts` |
| History of the ticket window, its element | `App`; the transitions are in `src/ticketNav.ts` |
| The widened task column | `TaskLanes` |
| Ticket texts already read | A memory made by `createDocumentMemory` (`src/ticketTexts.ts`), held by `App` |
| Review drafts of all tasks | `useReviews`, called by `App` |
| Which of the two windows is open, the settings or the graph | `App` |
| Where the circles of the graph were left, the order of the tiles and the tasks placed in them | A memory made by `createGraphMemory`, held by `App`; `graph.ts` reads and writes it |
| The view, the search and the sliders of the graph | A memory made by `createPanelMemory`, held by `App`; `TaskGraph` reads and writes it |
| Whether the task graph is switched on | `useSwitch`, called by `App`; kept in the cookie `gf-task-graph` |
| The choice about the New Year look | `useNewYear`, called by `App`; kept in the cookie `gf-new-year` |
| Tree or kanban, full screen, `Show all links` | `TaskDetail`; `Show all links` is kept in `localStorage` |
| The tree on the canvas: the placed cards, their drags, the tickets called from other tasks | `TaskTickets`, as one state; the transitions are in `src/layout/taskTree.ts`. Reset when another task is opened, except by a double click on its folder in the tree |
| Card drags of all tasks | A map held by `App`; `TaskTickets` writes the drags of its task there |
| Pan, zoom, the size of the viewport | `TaskTickets`: a changed tree is put where the cards in sight stay |
| What the pointer is on, the arrows last added by `Show all links` | `TicketTreeView` |
| The open balloon | `BalloonProvider` |

## Visual settings and the task graph

The gear in the header opens `Visual settings`, the list of the experimental units of the page. A unit is on until the
reader unticks it. Only what the reader has switched is written, to a cookie (`src/cookies.ts`), so that the choice holds
on every board of one computer; it is read again when the reader comes back to the tab. The window has `Task graph` and,
in the season, `New Year look` with `Decorate everything` and `Snowmen in the graph` under it, see
[New Year look](#new-year-look). The default of
`Task graph` is `TASK_GRAPH` in `src/experiments/useSwitch.ts`, that of `New Year look` is `NO_CHOICE` in
`src/new-year/choice.ts`, and those of
`Decorate everything` and `Snowmen in the graph` are `decoratesAll` and `drawsSnowmen` in the same file.

The `Graph` button beside `Tasks by state` opens the graph in a window over the whole page. Its code comes with the first
opening; if the file is not there, the window offers to reload the page. `graphData` makes the tasks, tickets and links of
the graph out of the answer of the board; a ticket whose task is not on the board is left out.

The open graph follows the polling. With the same circles and links only their looks change and nothing moves; a new one
comes in beside its neighbours and the graph is warmed a little. Where the circles were left is kept by `App` for
`Tasks` and `Tasks and tickets` while the page is open (`carry.ts`): the next opening shows them there. The camera is not
kept. A failure in a frame or in a handler stops the graph and goes to the error boundary around it.

Beside the graph stand two panels (`TaskGraphPanels.tsx`). `Settings` has the search by number and title, the sliders
of the forces and of the threshold of the links through tickets, `Show tasks without links` and the legend of the lines.
`Tasks` is the table of the shown tasks, the ones with more links first; with the tickets shown, the words of a ticket
find its task. A row under the pointer or with the focus lights its task, a click or `Enter` brings it to the middle, a
double click or `Shift+Enter` opens it, and the task under the pointer in the graph marks its row. The search dims what
does not have the words; `Esc` clears it first and closes the window next. With less motion the forces are worked out
once a slider has rested. `App` keeps the values of the panels while the page is open (`panels.ts`), not in a cookie.

The canvas takes what the panels leave, so the camera and `Fit` keep clear of them. In a window up to 1190 px wide they
stand under the graph, folded, and open one at a time over its lower part.

### The views of the graph

The first buttons of the window choose where the circles stand. `Graph`, the default, places them by the forces alone.
`Kanban` has a column for each state, on a phone a row; an empty one is thin. `Tiles` has a tile for each state in three
layers: `Start`, `In work`, which is never narrower than a third of the window, and `Finished`. `By state` and `By role`
cut a circle into sectors, see below. All four show every task, so `Show tasks without links` waits for `Graph`;
everything else works in every view. In the regions all links are dim, those within one region too, until the circle at
one of their ends is pointed at or its tile is dragged; only the line from a ticket to its own task keeps its strength.

The circles fly from one view to another, also when the last flight is not over, and the regions fade in and out; with
less motion it all happens at once. In a region the forces go on, but no circle leaves it. A task that belongs to another
region after a change on the board flies there, a new one comes to the emptiest place of its own, and the others give way
only where they have to.

Back in `Graph` every circle returns exactly to where it stood, those moved by hand included. The places are kept when the
graph has come to rest, not while a change is worked in: the reader may take it back in another view. Circles that would
lie on one another there are moved apart for the show, the kept places stay.

A tile is dragged by its head within its layer, a task anywhere in its tile, with the mouse or a finger. The tile stays in
its new place, the task as long as it keeps its state; in the other regions a dragged task is let go of. `Reset` puts all of it
back. Until then the order is the one that brings the tiles with linked tasks the closest, chosen when the view opens or
the window gets another size, not at every answer of the board. The view is kept with the values of the panels, what was
moved in the tiles with the places, both while the page is open.

What any view with regions needs stands apart from the shape of the regions: `field.ts` has the forces inside a region and
says what a view must tell about its regions, `flight.ts` moves a task, `places.ts` finds free places, `home.ts` changes
the view, keeps the places of `Graph` and brings the circles back; `memory.ts` is what outlives the window. The rectangles
are `boxes.ts` for the columns, `tiles.ts` for the tiles and their order, `grid.ts` for the regions of both on the screen
and `gridPaint.ts` for their picture; the sectors are `sectors.ts` for the geometry, `pie.ts` and `piePaint.ts`.

#### Sectors

`By state` has a sector for each state, `By role` one for each role and `NO TICKETS`. A task stands in the sector of the
role with the most tickets in it (`mainRole` in `roles.ts`); of equal ones the role that is rarer on the whole board has
it, so a new ticket may move other tasks with equal roles too.

The angle of a sector is its share of the tasks, however thin; an empty one is a line with `0` in its heading. The first
sector lies at the left, on a phone at the top, and the headings of the thin ones have the room opposite to it. Headings
give way to each other at the rim, names of tasks to the headings. On a phone the circle stands lower when headings of
empty sectors are stacked above it. When the numbers change, the angles go over smoothly and the circles ride with their
sector.

If a wide sector is too small for its circles, the whole picture gets larger and is shown from farther away, as in the
tiles. In a sector up to an eighth of the turn only its own circles get smaller, as far as they need to stand side by
side: zoom in to read them. Circles that not even a new deal of places would part stay where they are when the board
changes.

### Colouring by role

`Color` among the buttons of the graph changes only the paint of the circles: no circle moves. `State`, the default, gives
a task the colour and the icon of its state. `Role` draws its ring as arcs, one for each role with the share of its
tickets, in the colour of the role; `Blend` mixes one colour out of the colours of the roles by the same shares, in OKLab,
and lays a dark icon on it. A task with no tickets is grey. A ticket is a dot in the colour of its role in either palette.
The colours and the calculations are in `roles.ts`; the mixtures have colours of their own. The change takes a moment,
with less motion none. The choice is kept with the values of the panels while the page is open.

In `Role` and `Blend` a legend of the roles stands under the graph (`RoleLegend.tsx`). The mouse on a role, or a tap or
a key that chooses it, lights the tasks and tickets of that role, with the search only those that have both; a circle
under the pointer comes first, and a press on the empty field lets the role go. The tooltip of a task names the tickets by
role, and `Settings` shows the mixtures of every two roles in `Blend`. In a window up to 900 px wide the legend takes the
place of the line of counts; up to 1190 px, where the panels stand under the graph, it is hidden while a panel is open.

`TaskGraph.tsx` draws the window around a canvas. `graph.ts` runs the frames, which stop when nothing moves, and takes the
mouse and the fingers; `forces.ts` places the circles, `camera.ts` scales and frames them, `labels.ts` places the names,
`paint.ts` draws, `tip.ts` holds the words and the place of the tooltip. A circle shows its links and a tooltip under the
pointer or after a tap, and can be dragged; the wheel and two fingers zoom; `Fit` shows everything again. A double click or
a double tap closes the window and shows the task, and for a ticket the ticket in the tree, as its address does.

Both windows are a `<dialog>` opened with `useModalDialog`: the browser closes it by `Esc` and by "back" on Android and
gives the focus back to the button. An address typed into the open tab closes them.

## Main paths

- **Polling.** While the tab is visible, `useBoardPolling` reads the board every 5 seconds: `fetchBoard`, the check of the
  answer, `keepUnchanged`, new state. `createBoardReader` (`src/boardReader.ts`) keeps the order: only the answer to the
  latest request is shown.
- **Opening a task.** A click on a `TaskCard` changes the selection; `openTree` lays the tickets out with
  `layoutTicketGraph`; `TicketTreeView` adds the dragged offsets and the called tickets and draws cards and SVG arrows.
  The way of an arrow is kept in numbers (`src/layout/linePath.ts`); the text for SVG is made of them only when it is drawn.
- **Changes on the canvas.** A drag with the mouse or a pen moves cards with `dragCards`. `TaskTickets` passes every reading
  through `followBoard`, a pure function. When the task has other tickets or other links, `regrowTree` puts the new layout
  where most of the cards have stayed. After a double click on a folder, `enterTask` makes its task the tree, and all the
  rest of the canvas is carried over: it stands beside the tree in the order it had (`src/layout/apart.ts`). A tree that
  grows up to it later pushes on all that stands on that side, by as much as it needs. Otherwise the tree stays the same
  object, and nothing is computed again.
- **Fingers.** `TicketTreeView` tells a finger from a mouse by `pointerType` at each press and gives it to
  `useTreeTouch`. One finger moves the whole tree, also from a card, two fingers zoom it (`followFingers` in
  `treeTouch.ts`), and a double tap opens what a double click does: `createTaps` tells it by two touches, or by one
  touch and a `dblclick`, which is all that Safari on an iPhone gives (seen in the iOS 26.5 simulator, not on a real
  iPhone). A tap that opens drops the `click` and the `dblclick` still to come, which Safari sends to the window just
  opened (`dropRestOfTap`). A finger never moves a card. One that stands on an arrow for 0.4 seconds, or taps it, opens
  its balloon (`createHold`); the arrow is searched for in a wider strip than for a mouse, and the balloon stays until
  the next touch outside it, "back", leaving full screen, another task, or the confirmation or the note form opening or
  closing. `touch-action: none` on `.tree-viewport` keeps the browser from scrolling or zooming the page instead.
- **Ticket texts.** `TicketWindow` and the balloon get the texts through `useTicketTexts`: known texts are shown at once and
  read again. A ticket number in a text becomes a link (`src/markdown/remarkTicketLinks.ts`).
- **Review.** `ReviewBar`, then `useReviews`, then `postReview`; after the answer the board is read again.
- **Address.** `useBoardAddress` keeps the part after `#` equal to what is open; `src/boardAddress.ts` parses an address
  that comes from outside and finds what it names.

### Snowmen in the graph

While the New Year look is on and `Snowmen in the graph` is ticked, a task in the graph is a snowman, of snow, or of sand
with a straw hat and dark glasses where the page is warm. The scarf and the badge have the colour of the state. The lower
on the screen a snowman stands, the larger it is, and the near ones stand over the far ones. Tickets stay dots and lie over
the snowmen. The long shadow flows through the colours of the roles of the tickets, in the palette of the chosen colouring
(`State` takes that of `Role`), and is grey for a task without tickets; it lies under the lines. So the legend of the roles
is there in `State` too. The pointer, the names, the arrows, the tooltip and the camera take the size of a figure from
`figure.ts`. The name of a snowman is tried above it and at its sides first, below it, on the shadow, only at last. The
look is given to the graph as a property: a canvas reads no styles. Switching it moves no node in the graph; the camera
that still shows everything is fitted to the new figures. The box needs both `New Year look` and `Task graph`.

A snowman that flies to its place in another view, or to another region after a change on the board, waddles there like a
penguin: it leans from side to side, hops a little and shows the black toes of its galoshes by turns. When it hardly moves
any more, it plumps down, and a puff of snow or sand flies out from under it. The steps come from the way it has gone, not
from the time; a flight broken off by another one goes on without a landing. The settling of the forces, a drag and the
last slide of a task let go of inside its region are no run, and with less motion there is none. `run.ts` keeps the run of a task (`TaskNode.run`) and is the only place that says
how a figure differs from a standing one: the body with its badge, the toes, the shadow, the pointer and the arrows ask
there. The names and the tooltip keep to the place of the node and do not sway. No pose is a picture of its own: the canvas
is turned.

## New Year look

From 1 December to 6 January the page is dressed for the New Year: snow, or Santa among palms where the time zone of the
browser is a warm one. It is switched in two places that show one state, kept by `useNewYear` in `App`:

| What the reader does | State | Balloon at the top right | `New Year look` in the settings |
| --- | --- | --- | --- |
| unticks the box of the balloon | `off` | stays, with a cross | unticked |
| presses the cross, or unticks in the settings | `closed` | leaves until the next season | unticked |
| ticks in either place | `on` | is there, with two buttons for snow and palms | ticked |

The blue link `Visual settings` of the balloon opens the settings, and the focus returns to it. Under `New Year look`
stands `Decorate everything`, on by default: while it and the look are on, `html` has the attribute `data-ny-all` beside
`data-ny`, for the decorations of the task and ticket cards: small things that hang from them or stand on them, such as
bells, socks, gifts and mandarins, and, where it snows, snow caps, icicles and flakes (`look.css`, `things.css`). Unticked, the cards are clean; the hat, the garland, the decorations of the role boxes and of the balloon,
the snowman or Santa and the snow or the beach of the page stay. `Snowmen in the
graph`, on by default too, is told in [Snowmen in the graph](#snowmen-in-the-graph). Outside the season the settings have none of the three rows.

While the graph is open, the snow of the board under it is not drawn.

The window of the task graph is dressed too, and its boxes are the same two. No decoration moves a task, and none asks
for a frame of the graph.

| In the graph window | When |
| --- | --- |
| a hat on `Task graph`; snow falling behind the graph and the panels, or an evening beach | `New Year look` |
| a snowman, or Santa, where a column of `Kanban` or a layer of `Tiles` has room; warm: Santa in the corner of `Graph` | `New Year look` |
| snow on the panels and on the columns and tiles | `Decorate everything`, snow |
| a hat on the largest circle; snow on the circles of tasks where it snows | `Decorate everything`, `Snowmen in the graph` unticked |

`graphDressOf` in `choice.ts` decides this, `graphHost.ts` where the figure stands. `GraphNewYear.tsx` loads the rest
only while the look is on: `graphPaint.ts` draws on the canvas through the `Dressing` of `task-graph/dressing.ts`,
`graph.css` on the page around it. The falling snow is that of the board; no flake is drawn over a name.
Nothing here draws on a snowman or on a sector: of the snowmen only `graphDressOf` asks, whether their box is ticked.

The choice is kept in the cookie `gf-new-year` for 60 days: `<season>.<state>`, then `snow` or `warm` for a picked
weather, then `all` or `plain` once `Decorate everything` has been switched, then `snowmen` or `circles` once `Snowmen in the graph`
has been; nothing is written until the reader switches
something. Outside the season and while the state is `closed`, the styles and the pictures of the look are not loaded. To
remove the look, delete `src/new-year/` and `src/experiments/NewYearUnits.tsx`, their use in `App.tsx` and
`VisualSettings.tsx`, the `dress` of `GraphWindow.tsx` and `TaskGraph.tsx`, and what this file says about them;
`task-graph/dressing.ts` and its use in `graph.ts`, `paint.ts`, `gridPaint.ts` and `sprites.ts` are then left with
nothing that calls them and can go too. The snowmen of the graph are `src/task-graph/snowman.ts` and
`run.ts`, and the figure of a snowman in `figure.ts`.

## Run and check

You need Node.js 24. Run the commands in `board/`, after `npm ci`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server; it passes `/api` to a board host on `127.0.0.1:5180`, which has to be running (see [Quick start](../README.md#quick-start)) |
| `npm test` | Tests of the `.ts` files, with the test runner of Node.js |
| `npm run typecheck` | Type check |
| `npm run lint` | Linter |
| `npm run build` | Runs the linter and the type check, then builds the page into `../src/GrayFactory.Board/wwwroot` |
| `npm run build:demo` | The public demo into `dist-demo/`, with its checks |
| `npm run storybook` | Components one by one, on port 6006 |
| `npm run build-storybook` | The same as a static site in `storybook-static/` |

The components have no unit tests: look at them in Storybook and in the running page.
