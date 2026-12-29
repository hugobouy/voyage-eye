# Security

## Use it on your own computer only

Voyage Eye is made for one person, on their own computer. **It has no login.** Anyone who can reach it can read, change and delete all
journeys. So:

- Do not put it on a server or a network, and do not open it with a proxy, a tunnel or port forwarding.
- It only listens on `127.0.0.1`, which other computers cannot reach. It refuses requests from other websites, and those that
  carry the usual marks of a proxy. Some proxies leave no mark: do not rely on this.
- Other people with an account on the same computer can reach it while it runs.

## What it downloads

`npm run setup` downloads, after asking:

- the railways, from the releases of this project on GitHub
- the list of stations, from Trainline's project on GitHub. The app downloads it by itself if it is missing
- today's timetables, from the railway companies and the national access points. Addresses: [scripts/sources.json](scripts/sources.json)
- past timetables, from the Transitous archive on Zenodo

`npm install` downloads the libraries from npm. The daily job for macOS downloads timetables too, only if you install it.

## What leaves your computer

- Your journeys stay in the `data` folder. There is no account, no statistics and no tracking.
- The map comes from [OpenFreeMap](https://openfreemap.org). Your browser asks it for the parts of the map you look at. So it sees your IP
  address, and can guess the area of a journey, but not its trains, dates or names.
- Servers you download from see your IP address, as always.

The file of saved journeys is not encrypted: it says where you were and when. Think before you share it.

## Supported version

Only the [latest release](https://github.com/hugobouy/voyage-eye/releases/latest) gets fixes.

## Report a problem

Please do not open a public issue. On GitHub, open the **Security** tab of this project and choose **Report a vulnerability**. Only the
maintainers can read it. Say which version you use, what happens and how to repeat it. This is a project made in free time: an answer can take
some days.
