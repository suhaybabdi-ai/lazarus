# Lazarus v2

v1 failed as soon as healthy parts made the odd mistake. In v2, healthy parts drop up to 3% of requests and sometimes reply slowly, and the controller has to tell that apart from a real fault.

![Lazarus v2 replay page](../docs/screenshot-v2.png)

Open `lazarus.html` in a browser and press Play. There is nothing to install.

## What changed

Lazarus now acts only when a part loses 15% or more of its requests on two readings in a row. One bad reading is ignored. It then uses response time to choose a repair, and undoes the repair if the errors continue.

## Results

40 new scenarios, fixed by SHA-256 hash before scoring and scored once. 30 can be repaired, 5 cannot, and in 5 nothing is broken.

| Policy | Correct answers | Repairable cases recovered | Repairs to healthy parts |
|---|---|---|---|
| Lazarus | 74.4% | 30 of 30 | 0 |
| Simple controller | 57.4% | 30 of 30 | 0 |
| Restart everything | 38.0% | 6 of 30 | 50 |
| Do nothing | 21.0% | 0 of 30 | 0 |

## Where it fails

- **The lead is smaller than it looks.** The simple controller waited for one more reading than Lazarus. Given the same patience it gets 64.0%, so the fair gap is about 10 points.
- **Heavy noise still breaks it.** With 15% background errors it recovers 7 of 30.
- **It misses weak faults.** When broken parts lose only 12% to 25% of requests it recovers 22 of 30. The simple controller recovers all 30.
- **It is still a toy.** The faults and the noise are made up, so this says little about a real service.

## Run the checks

```
node test.cjs      # checks the simulator and controllers
node stress.cjs    # runs both controllers in harder worlds
node build.cjs     # rebuilds lazarus.html
```

`score.cjs` runs once only and `scoring.lock` stops a second run. To repeat it, copy the folder, delete `scoring.lock`, `scores.json` and `results.js` from the copy, then run `node score.cjs holdout.json <hash in scoring.lock>`.
