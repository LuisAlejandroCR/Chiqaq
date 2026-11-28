# nulls.py: the permutation nulls of PREREGISTRO.md section 6 and Amendment 2 (N0-N3) and the two
# degradations of the sensitivity curve. One independent random stream per record, null and replicate.
import hashlib
import random

from .load import Cord

SEED = 1549
N_REPLICATES = 1000
# stream codes: the primary null of section 6 is N0, and its harder null is N2
N0, N1, N2, N3, SWAPS, NOISE = 0, 1, 2, 3, 4, 5


def record_key(quipu_id, record_index):
    """A stable integer for a (quipu_id, record_index) pair; independent of the order of the input."""
    return int.from_bytes(hashlib.sha256(f"{quipu_id}|{record_index}".encode()).digest()[:8], "big")


def stream(key, null_code, replicate, salt=0):
    """The random stream of one record, one null and one replicate, derived from the seed 1549."""
    material = f"{SEED}|{key}|{null_code}|{replicate}|{salt}".encode()
    return random.Random(int.from_bytes(hashlib.sha256(material).digest()[:16], "big"))


def permute_cords(cords, rng):
    """N0: whole cords move (color and value together, nulls included); the group id of each position
    stays where it is, so the S1 group sizes and spacings are fixed. S2 groups are recomputed later."""
    order = list(range(len(cords)))
    rng.shuffle(order)
    return tuple(Cord(cords[i].order, cords[j].color, cords[j].value, cords[i].group_id)
                 for i, j in enumerate(order))


def permute_values(cords, rng):
    """N2 (the harder null): values shuffled among cords; color sequence and group boundaries fixed."""
    order = list(range(len(cords)))
    rng.shuffle(order)
    return tuple(Cord(c.order, c.color, cords[j].value, c.group_id) for c, j in zip(cords, order))


def nearest_cord_count(n, available):
    """The donor cord count: n if present, else the nearest (the smaller one on a tie)."""
    return min(available, key=lambda m: (abs(m - n), m))


def donor_pool(records):
    """{cord count: [(record key, values)]} over the given (key, cords) records (the evaluable ones)."""
    pool = {}
    for key, cords in records:
        pool.setdefault(len(cords), []).append((key, tuple(c.value for c in cords)))
    return pool


def substitute_values(cords, key, pool, rng):
    """N3: the values of the record are replaced by those of another record with the same number of
    cords (the nearest number if none); colors and boundaries stay. Returns (cords, donor cord count)."""
    n = len(cords)
    usable = {m: [d for d in ds if d[0] != key] for m, ds in pool.items()}
    usable = {m: ds for m, ds in usable.items() if ds}
    if not usable:
        return tuple(cords), None
    m = nearest_cord_count(n, usable)
    donor = rng.choice(usable[m])[1]
    values = list(donor[:n]) + [None] * max(0, n - len(donor))
    return tuple(Cord(c.order, c.color, values[i], c.group_id) for i, c in enumerate(cords)), m


def swap_cords(cords, k, rng):
    """Curve D(i): k swaps of two distinct cords, on 2k distinct positions (disjoint swaps)."""
    positions = rng.sample(range(len(cords)), 2 * k)
    out = list(cords)
    for a, b in zip(positions[::2], positions[1::2]):
        out[a] = Cord(cords[a].order, cords[b].color, cords[b].value, cords[a].group_id)
        out[b] = Cord(cords[b].order, cords[a].color, cords[a].value, cords[b].group_id)
    return tuple(out)


def noisy_values(cords, e, rng):
    """Curve D(ii): each value times a random factor in [1 - e, 1 + e], without rounding (null stays null)."""
    if e == 0:
        return tuple(cords)
    return tuple(Cord(c.order, c.color, None if c.value is None else c.value * rng.uniform(1 - e, 1 + e), c.group_id)
                 for c in cords)
