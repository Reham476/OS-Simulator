PAGING_ALGORITHMS = ["FIFO", "LRU", "Optimal"]


def run_page_replacement(algorithm, pages, num_frames):
    frames = []
    fifo_order = []
    last_used = {}
    steps = []
    faults = 0
    hits = 0

    for step_idx, page in enumerate(pages):
        evicted = None
        replaced_slot = None

        if page in frames:
            hits += 1
            status = "HIT"
            replaced_slot = frames.index(page)
            last_used[page] = step_idx
            event = f"Page {page} already in Frame F{replaced_slot + 1} (HIT)"
        else:
            faults += 1
            status = "FAULT"
            if len(frames) < num_frames:
                frames.append(page)
                fifo_order.append(page)
                replaced_slot = len(frames) - 1
                event = f"Page {page} loaded into free Frame F{replaced_slot + 1} (Cold Miss)"
            else:
                if algorithm == "FIFO":
                    victim = fifo_order.pop(0)
                    reason = "oldest loaded page"
                elif algorithm == "LRU":
                    victim = min(frames, key=lambda p: last_used.get(p, -1))
                    if victim in fifo_order:
                        fifo_order.remove(victim)
                    reason = "least recently used"
                elif algorithm == "Optimal":
                    future = pages[step_idx + 1:]
                    def next_use(p):
                        return future.index(p) if p in future else float("inf")
                    victim = max(frames, key=lambda p: (next_use(p), -frames.index(p)))
                    if victim in fifo_order:
                        fifo_order.remove(victim)
                    reason = "farthest future use"
                else:
                    raise ValueError(f"Unknown algorithm: {algorithm}")

                evicted = victim
                slot = frames.index(victim)
                frames[slot] = page
                fifo_order.append(page)
                replaced_slot = slot
                event = f"Page {page} replaced Page {victim} in F{slot + 1} ({reason})"

            last_used[page] = step_idx

        padded = list(frames) + [None] * (num_frames - len(frames))
        steps.append({
            "step": step_idx + 1,
            "page": page,
            "frames": padded,
            "status": status,
            "evicted": evicted,
            "slot": replaced_slot,
            "event": event,
        })

    total = len(pages)
    fault_rate = round((faults / total * 100.0), 2) if total > 0 else 0.0
    hit_rate = round((hits / total * 100.0), 2) if total > 0 else 0.0

    return {
        "algorithm": algorithm,
        "steps": steps,
        "faults": faults,
        "hits": hits,
        "total": total,
        "fault_rate": fault_rate,
        "hit_rate": hit_rate,
        "num_frames": num_frames,
    }


def compare_all_paging(pages, num_frames):
    return {
        name: run_page_replacement(name, pages, num_frames)
        for name in PAGING_ALGORITHMS
    }
