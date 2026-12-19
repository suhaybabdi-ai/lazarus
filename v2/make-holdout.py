import json, random, hashlib, secrets
r = random.Random(secrets.randbits(64))
kinds = ["hang","slow","outage","stale","silent"]
T = ["api","cache","db"]
cases = []
def case(faults):
    cases.append({"id": secrets.token_hex(4), "seed": r.randrange(1, 2**31), "faults": faults,
                  "noise": round(r.uniform(0, .03), 4), "spikes": round(r.uniform(0, .05), 4)})
for _ in range(30):
    a, b = r.sample(T, 2); case([{"target": a, "kind": r.choice(kinds)}, {"target": b, "kind": r.choice(kinds)}])
for _ in range(5):
    a, b = r.sample(T, 2); case([{"target": a, "kind": "permanent"}, {"target": b, "kind": r.choice(kinds)}])
for _ in range(5): case([])
r.shuffle(cases)
data = json.dumps(cases).encode()
open("new-holdout.json", "wb").write(data)
print(len(cases), hashlib.sha256(data).hexdigest())
