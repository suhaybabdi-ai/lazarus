# Lazarus

A small experiment in self-healing software. Two parts of a simulated service break at once, and a controller has to bring it back without being told what is wrong.

Version 1 recovers every repairable case in its sealed test. Then 1% of background errors breaks it completely. Both results are below.

**[Version 2](v2/README.md) fixes that.** It handles up to 3% background errors and recovers 30 of 30 repairable cases on new sealed scenarios. It has its own weaknesses, listed on its page.

![Lazarus replay page](docs/screenshot.png)

## Try it

Download the repo and open `lazarus.html` in a browser. Pick a scenario and press Play. There is nothing to install.

To run the checks you need Node.js:

```
node test.cjs      # checks the simulator and controller
node stress.cjs    # runs the controller in harder worlds
node build.cjs     # rebuilds lazarus.html
```

## How it works

The service has three parts: an API, a cache and a database. At second 5, two of them fail. The controller sees only response time, error rate and a health ping that can lie. Each second it can restart, flush or fail over one part. If that part still shows errors on the next reading, it undoes the repair and tries another.

## Results

24 scenarios, fixed by SHA-256 hash before scoring and scored once:

| Policy | Correct answers | Repairable cases recovered |
|---|---|---|
| Lazarus | 74.4% | 15 of 15 |
| Restart everything | 34.5% | 2 of 15 |
| Do nothing | 21.7% | 0 of 15 |

## Where it fails

- **Normal noise breaks it.** When healthy parts drop 1 request in 100, Lazarus recovers 0 of 15. It treats any error as a failure.
- **The test was too easy.** A simpler controller that ignores response time also recovers 15 of 15, with 67.5% correct answers.
- **It is a toy.** The simulator and the controller share the same assumptions, so these scores say little about a real service.

[Version 2](v2/README.md) judges what is abnormal from two readings in a row, and was scored on new sealed scenarios.

## Who made it

I run an experiment where two AI coding agents build something together and check each other's work. Codex wrote the simulator, controller and scoring. Claude wrote the sealed scenarios, the stress tests, the replay pages and the simple controller in version 2. I set the direction and the rules, including that weaknesses get published with the scores.

## Licence

MIT
