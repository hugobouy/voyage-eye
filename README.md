<h1>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logo-dark.svg">
  <img src="docs/brand/logo.svg" alt="Voyage Eye" height="64">
</picture>
</h1>

Voyage Eye turns a train journey you made into an animated map video, on your own computer.

![A clip made with Voyage Eye: a map, on which a line follows the railway from one station to the next, with the names of the stations, the date and the distance](docs/media/clip.webp)

**Made for your YouTube videos, monetised ones included,** as long as you paste the credits in the description. The app writes them for you. We only choose
maps and timetables whose terms allow commercial use, with one open point: the [Italian timetables](#good-to-know).

**It runs on your own computer.** You use it in your browser, but it is not a website: a small program on your computer does the work. There is no account, and your
journeys and videos stay with you. Only the pictures of the map come from the internet, from OpenFreeMap. It sees your IP address and the area you look at, but not
your trains, dates or names. [More about this](SECURITY.md#what-leaves-your-computer).

[Install](#install) · [Your first video](#your-first-video) · [What is covered](#what-is-covered) · [Good to know](#good-to-know) ·
[Common problems](#common-problems) · [Help and contribute](#help-and-contribute)

## What it does

- **Finds the train you took,** by stations and date. Other trains, ferries and buses are entered by hand.
- **Draws its route on the real railways.** You can correct it with a click on the map.
- **Makes a video** of 6, 8 or 12 seconds, longer when the journey has several legs. You choose one of five looks, the colour of the route and the texts.
- **Exports it** as an MP4 file, up to 4K at 60 frames per second, ready for your video editor. It can also save a still image.

It is free. The app and the texts in the videos are in English.

![The first page, with three journeys shown as tiles: Holyhead to Dublin, Madrid to Barcelona, and Paris to Marseille](docs/media/journeys.webp)

The journeys in these pictures are only examples.

## Install

You need an internet connection, and to type a few commands, once.

### What your computer needs

| | Needed | Good to have |
|---|---|---|
| **System** | macOS, Windows or Linux | |
| **Memory** | 8 GB (our estimate) | 16 GB, as on the computer we use |
| **Disk** | 1 GB of free space, and more for your videos | |
| **Graphics** | Any that draws maps in the browser (WebGL) | A graphics card or chip that encodes H.264 video. Most computers have one |
| **Browser** | A recent Chrome, Safari or Firefox | |

The railways alone take about 1.4 GB of memory, and the browser needs its own. We have not tried a computer with less than 16 GB. Without help from the graphics card,
an export still works, but can take many minutes in 4K. If it is slow, choose 1080p and 30 frames per second.

### 1. Install Node.js

Download this free program, **version 26 or newer**, from [nodejs.org](https://nodejs.org/en/download), and install it. On Linux, the version that comes with the system is often too old.

### 2. Get Voyage Eye

Open the [latest release](https://github.com/hugobouy/voyage-eye/releases/latest). Under **Assets**, download **Source code (zip)**, and unzip it. On Windows,
right-click the file and choose **Extract All**. Put the folder where you want to keep it, such as your documents.

If you know Git, you can clone the project instead: `git clone https://github.com/hugobouy/voyage-eye.git`

### 3. Open a terminal in the folder

A terminal is a window where you type commands. The right folder is the one that contains `package.json`.

- **Mac:** open the app **Terminal**. Type `cd` and a space, drag the folder from the Finder into the window, and press Return.
- **Windows:** open the folder in File Explorer. Click its address bar, type `cmd`, and press Enter.
- **Linux:** in most file managers, right-click inside the folder and choose **Open in Terminal**.

### 4. Install and start

Type these commands one after the other. Press Enter after each, and wait until it has finished.

```
npm install
```

This downloads the parts the app is made with.

```
npm run setup
```

This downloads the railways, the list of stations, and the timetables since January 2026, about 140 MB. It first says what it will
download, and waits for you to type `y`. It takes a few minutes. You can interrupt it and run it again: it continues where it stopped.

```
npm start
```

After a few seconds it says that Voyage Eye is ready. Open **http://127.0.0.1:5173** in your browser. Keep the terminal open while you use the app.

### Stop, and start again

To stop, press Ctrl-C in the terminal, also on a Mac. The next time, open a terminal in the folder and type only `npm start`.

**After a trip, run `npm run setup` again within a few days.** It adds the timetables of the day. Companies remove past days from theirs, and not all of them can be
found again later.

### Update

Your journeys and the timetables are in the folder `data`, inside the folder of Voyage Eye. **Do not delete it.**

1. In the app, open **Settings** and choose **Save to a file**. This is a copy of all your journeys, to be safe.
2. Stop the app.
3. Download and unzip the new release, as above. Move the folder `data` from the old folder to the new one. With Git, only type `git pull`.
4. In the new folder: `npm install`, then `npm run setup`, then `npm start`.

The file of journeys also works on another computer: **Settings**, then **Add from a file**. To remove Voyage Eye, delete its folder.

## Your first video

**1. Look for your train.** Choose **Add a journey**, enter the date and the two stations, and choose **Find trains**. Pick each station in the list that opens
while you type.

**2. Save it.** Choose **Save** next to the train you took. If it is not there, choose **Enter it by hand**.

![The list of trains from Paris to Marseille on 14 March 2026, with their times and a Save button for each](docs/media/search.webp)

**3. Check the route.** The first one takes a few seconds. If the line is wrong, zoom in and click the railway your train took. If you changed trains, choose
**Add a leg**.

![The page of a journey: its stops on the left, and the route from Paris to Marseille on a map](docs/media/route.webp)

**4. Choose how it looks.** Choose **Make the video**. Change the look of the map, the colour, the length and the texts, and play the preview.

![The Video tab: the choices on the left, and on the right the preview, the size of the file and the button Export video](docs/media/video.webp)

**5. Export it.** Choose **Export video**, and keep the page open until your browser has saved the file. Then choose **Copy credits**, and paste
them in the description of your own video. [Why?](#good-to-know)

A 4K clip of 8 seconds took about 10 seconds on a Mac with an M1 Pro chip. Other computers can be much slower.

## What is covered

Trains are found in the timetables saved on your computer:

| Company | Where | Dates |
|---|---|---|
| SNCF | France, and its trains to other countries | January to 12 December 2026, then from about your first setup |
| Trenitalia France | France, and to Italy | From 18 January 2026 |
| Eurostar | France, Great Britain, Belgium, the Netherlands, Germany | From 19 January 2026 |
| Renfe | Spain, and to France and Portugal | From 18 January 2026 |
| Trenitalia | Italy, and its trains to other countries | 23 May to 12 December 2026, then from about your first setup |
| Italo | Italy | From about your first setup |

"Your first setup" is the day you first ran `npm run setup`: no archive has the dates before it. Times can be some weeks old. Only direct trains are found, up to today.

**By hand:** all other trains, such as those inside Great Britain, Ouigo in Spain, Iryo and Trenord, and every ferry and bus.

**Routes:** trains follow the railways in France, Great Britain, Italy, Spain, Belgium, the Netherlands and western Germany (North Rhine-Westphalia).
**There is no route in other countries,** such as Switzerland, Luxembourg, Portugal and the rest of Germany. A train that stops there can be saved, but its journey
cannot become a video. Ferries and buses have a dashed line that only joins their stops.

The page **What is covered**, in the app, says which timetables your computer has.

## Good to know

- **A timetable is not proof that a train ran.** It says what was planned. The route is the most likely one, not a record.
- **The credits must go with the video.** The map, the railways and the timetables are free to use, but most of their licences ask you to
  name them. The credit of the map is always in the picture. The rest is in the text of **Copy credits**.
  [Data and licences in short](docs/data-and-licences.md). This is our reading of the terms, not legal advice.
- **Italian timetables** may be used free of charge if they are named. Nobody has said clearly whether this includes videos that earn money. [What we know](docs/in-depth/data-sources.md#italy-open-points).
- **Only on your own computer.** The app has no login: do not put it on a server or a network. [Security](SECURITY.md) says why.

## Tested on

| Computer | What was tested |
|---|---|
| Mac with an M1 Pro chip | Used during the whole development. 4K exports in Chrome, and whole exports in Safari 27 and Firefox 149 |
| Windows and Linux | Automatic tests only, on machines without a graphics card: installation, a train search, and the export of a short 1080p video in Chrome |

Nobody has tried a real Windows or Linux computer yet, so the speed of an export there is not known. If you try one, please
[tell us how it went](https://github.com/hugobouy/voyage-eye/issues).

Screen readers and touch screens were not tested.

## Common problems

**"Voyage Eye needs Node.js 26 or newer", or `npm` is not found.** Install Node.js from [nodejs.org](https://nodejs.org/en/download), then open a new
terminal.

**On Windows, "running scripts is disabled on this system".** You are in PowerShell. Type `cmd`, press Enter, and try again.

**npm cannot find `package.json`.** The terminal is in another folder. See [step 3](#3-open-a-terminal-in-the-folder).

**"Port 5173 is used."** Voyage Eye is probably already running in another terminal: use that one, or stop it with Ctrl-C. If another program uses the port,
choose another one, then open the address that the app gives:

- Mac and Linux: `VOYAGE_EYE_PORT=5180 npm start`
- Windows, in the window opened with `cmd`: `set VOYAGE_EYE_PORT=5180`, then `npm start`

**"Not everything could be downloaded", or "Rail network not available".** Stop the app, run `npm run setup` again, and start the app. What was saved is kept.

**A station is not in the list.** Type less, or only the city: the main station comes first.

**"No train found".** Only direct trains are searched: look for each train of a journey with a change. The date may also not be covered.
You can always enter the train by hand.

**"Route not found".** A stop is in a country without railways in the app, or has no railway nearby. If the message names a via point, move it or
remove it. Or enter by hand only the part that is covered.

**"This browser cannot export the video".** Your browser cannot make a file of that size. When the message proposes another size, choose it. Otherwise, use a
recent version of Chrome.

**"Map not loaded".** Check your internet connection, then try again. If other websites work, try a recent version of Chrome.

**"Cannot reach the local server".** The terminal was closed, or the app was stopped. Start it again with `npm start`.

## Help and contribute

- **A question, a problem or an idea:** [open an issue](https://github.com/hugobouy/voyage-eye/issues). For a security problem, follow [SECURITY.md](SECURITY.md) instead.
- **To help with the code or the documents:** [CONTRIBUTING.md](CONTRIBUTING.md) says how to start.
- **To know more:** [how it works](docs/how-it-works.md), [what is next](docs/what-is-next.md), and [all documents](docs/README.md).

## How it was made

Voyage Eye was developed with Claude agents (Claude Code, the coding agents of Anthropic), directed and checked by a human. The rules they follow are in
[AGENTS.md](AGENTS.md). The project is independent of Anthropic.

## Licence and thanks

**Licence.** The code is under the [MIT licence](LICENSE). Timetables, maps and stations keep [their own licences](docs/data-and-licences.md). The ready-made file of railways is
© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). The pictures on this page contain data of the sources in the [credits](docs/credits.md).

**Thanks** to the people and organisations who publish the data. They are named in the [credits](docs/credits.md). None of them made, checked or endorsed this app.
