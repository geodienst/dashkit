# Creating a dashboard

Follow these instructions when someone wants to create or change a map dashboard with `@geodienst/dashkit`. Assume they have no programming knowledge.

While you follow them, they replace the developer rules of this repository (e.g. test-driven development, the user runs the tests): the person you work with is not a developer.

These instructions mention other files as `<dashkit>/…`. To find out what `<dashkit>` stands for, look into the dashboard folder:

1. If the folder `node_modules/@geodienst/dashkit/docs` exists, `<dashkit>` is `node_modules/@geodienst/dashkit`. Read the files there, not online.
2. If it doesn't exist, but the dashboard has a `package.json` that lists `@geodienst/dashkit`, run `npm install` and look again.
3. If it still doesn't exist, read the files online. Don't download the repository. `<version>` is the installed version (`version` in `node_modules/@geodienst/dashkit/package.json`), or for a new dashboard the latest one (`npm view @geodienst/dashkit version`):
   - `<dashkit>/docs/…` is `https://raw.githubusercontent.com/geodienst/dashkit/v<version>/docs/…`
   - every other `<dashkit>/…` is `https://raw.githubusercontent.com/geodienst/dashkit/v<version>/projects/geodienst/dashkit/…`
4. After you have installed the package in a new dashboard, look again, starting with 1.

Before you start, check that Git and Node 26 are installed. If one is missing, install it, or guide the person through installing it, in plain words.

## 1. Talk plainly

- The person can't program. Don't show code and don't use technical terms.
- Ask one question at a time.
- Show results in the browser instead of explaining code.

## 2. Get the data

The goal is to show a first draft as early as possible. So ask only what that draft needs, one after another:

- the purpose of the dashboard and who will use it
- the title
- the data: where it is (e.g. a Google Sheet or a CSV file). Ask for a sample and check that it is usable:
  - one row per item
  - a name, a longitude and a latitude per row
  - a Google Sheet must be shared as "Anyone with the link can view"

Everything else (filters, lists, icons, texts, languages, look) comes later, step by step.

## 3. Show a first draft

As soon as the data is usable, build a page with only the title and a map that shows one marker per item (see "How to build" below). Start it and let the person look at it in the browser. Tell them that they can type "help" at any time to see the available commands (see "Commands" in step 4). When they like it, save it as described in step 4.

## 4. Build together, step by step

Ask the person what should come next. If they don't know, do the same as for the command "what next" (see "Commands" below).

For each wish:

1. If it could also be a question you can answer in the chat (e.g. "give me a list of all institutions"), answer it and ask "Do you want to see this in the dashboard?". Continue only if they say yes.
2. Check it against the catalogue (see step 5).
3. Build it right away, without asking first. Place it on the same page as the map, so that both are visible at once, e.g. a list beside the map. Use tabs only if the person asks for them.
4. Run the tests (`npm test`) yourself: the person can't judge test results.
5. Start the dashboard (`npm start`) and let the person look at it in the browser.
6. Ask whether they like what they see, and suggest a few changes they could make instead, e.g. put it on the other side, use a different icon, change a text. Suggest only changes the catalogue allows.
7. If they want a change, make it and go back to 5. If they like it, save the step: commit everything with a short message in plain words that says what the step added, e.g. "Filter by category". Then ask what should come next.

If they don't ask for a change but go straight on to the next wish, that also means they like it: save the step before you start on the new wish.

Repeat until the person says the dashboard is done.

### Commands

The person can type these commands at any time. Follow them also when the person asks for the same thing in their own words or language. A command is not a wish: don't save anything because of it.

#### "help"

Show this list, in the person's language. Keep the command names as they are:

- **help** – shows this list
- **what next** – suggests what could be added to the dashboard
- **history** – shows all saved steps and lets you go back to one of them
- **revert** – throws away everything since the last saved step

#### "what next"

1. Look at what the dashboard already shows and which columns its data has.
2. Read the catalogue (see step 5).
3. Show a numbered list of 3 to 5 things that the catalogue allows, that fit the data and that the dashboard doesn't have yet. One sentence each, in plain words.
4. Ask which one they want. Their choice is a wish: build it as described above.

#### "history"

1. Run `git log`. If there are no saved steps, say so and stop.
2. Show the saved steps as a numbered list in plain words, newest first, with date and time.
3. Ask whether they want to go back to one of them, and to which one. If they don't, change nothing and stop.
4. Run `git status --short`. If it shows changes, do steps 2, 4, 5 and 6 of "revert". If the person says no there, stop.
5. If they chose the newest step, skip this step. Otherwise run `git revert --no-commit <chosen step>..HEAD` and commit with a message like "Back to: Filter by category". Never use `git reset` to go back to an older step: the history must keep everything, so that the person can also return to a step after the chosen one.
6. Run `npm install`, start the dashboard and let the person look at it.

#### "revert"

1. Run `git status --short`. If it shows no changes, say that there is nothing to throw away, offer "history" to go back further, and stop.
2. Find out what changed: read `git diff HEAD` and the new files (marked `??`).
3. Tell the person to which saved step the dashboard goes back (message, date and time of the last commit).
4. List everything that will be lost, in plain words, as the person sees it in the dashboard, e.g. "the list beside the map", "the new title". Name wishes noted in `WISHES.md` too, if they would be lost.
5. Warn that this can't be undone, and ask "Do you really want this?". Wait for the answer. If it isn't a clear yes, change nothing and stop.
6. Run `git reset --hard` and then `git clean -fd`, both in the dashboard folder.
7. Run `npm install`, start the dashboard and let the person look at it.

## 5. Check every wish against the catalogue

`<dashkit>/docs/create-dashboard/components.md` lists everything that is possible. What isn't in it isn't possible yet.

- **Possible:** note which component does it.
- **Not possible:** say clearly that it isn't possible yet. Explain that a developer could extend the library, but that this is more work. Propose the closest alternative that works now, and let the person choose.
- For each wish that can't be fulfilled, advise the person to open an issue at <https://github.com/geodienst/dashkit/issues/new>, so the developers learn about it. Write the issue for them: a short title and a plain text saying what they want and why. Let them choose:
  - **now:** give them the title and text to paste into the issue.
  - **later:** collect the wish in `WISHES.md` in the dashboard folder, and remind them of the open wishes at the hand-over.
  - **not at all:** drop the wish and don't bring it up again.

## 6. How to build

- Create the dashboard as a new Angular app in the folder the person opened. It must be a Git repository (`ng new` creates one, if Git is installed). Use the Angular version the library requires (see `peerDependencies` in `<dashkit>/package.json`).
- Install the latest version from npm (`npm install @geodienst/dashkit@<version>`) and set it up as described in the package README (`<dashkit>/README.md`).
- To learn how a component is used, read its files: for `gd-<name>`, `<dashkit>/src/lib/<name>/<name>.ts` lists its inputs and outputs, and `<name>.spec.ts` next to it shows it in use.
- In the dashboard's code, import the components only from `@geodienst/dashkit`, never from the files you read.
- The dashboard loads its data itself. A Google Sheet shared as "Anyone with the link can view" is available as CSV at `https://docs.google.com/spreadsheets/d/<sheet id>/gviz/tq?tqx=out:csv`.
- Never change the library, also not the files in `node_modules`.

## 7. Hand over

Write in the new dashboard folder:

- `AGENTS.md` (read by most AI tools) and `CLAUDE.md` (read by Claude Code), each with only this line, so that an AI session started later in the dashboard folder finds these instructions again:

  ```markdown
  To change this dashboard, read and follow `node_modules/@geodienst/dashkit/docs/create-dashboard/INSTRUCTIONS.md`. If it doesn't exist, run `npm install` first.
  ```

- a `README.md` in plain words: how to start the dashboard and how to update its data.

If `WISHES.md` still contains wishes, remind the person to open an issue for each, as in step 5.

Putting the dashboard online isn't covered by these instructions. If the person asks, say so and suggest asking the developers.
