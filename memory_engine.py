MEMORY_ALGORITHMS = ["First Fit", "Best Fit", "Worst Fit"]


def run_memory_allocation(algorithm, block_sizes, processes, dynamic_split=False):
    blocks = []
    for i, size in enumerate(block_sizes):
        blocks.append({
            "id": f"B{i + 1}",
            "capacity": size,
            "free": size,
            "allocations": [],
        })

    steps = []
    results = []

    for step_num, p in enumerate(processes, start=1):
        pid = p["pid"]
        req = p["size"]
        candidates = []

        for idx, b in enumerate(blocks):
            if dynamic_split:
                if b["free"] >= req:
                    candidates.append((idx, b["free"]))
            else:
                if not b["allocations"] and b["capacity"] >= req:
                    candidates.append((idx, b["capacity"]))

        chosen_idx = None
        if candidates:
            if algorithm == "First Fit":
                chosen_idx = candidates[0][0]
            elif algorithm == "Best Fit":
                chosen_idx = min(candidates, key=lambda x: (x[1], x[0]))[0]
            elif algorithm == "Worst Fit":
                chosen_idx = max(candidates, key=lambda x: (x[1], -x[0]))[0]

        cand_str = ", ".join(f"{blocks[i]['id']}({sz}K)" for i, sz in candidates) if candidates else "None"

        if chosen_idx is not None:
            blk = blocks[chosen_idx]
            before_free = blk["free"]
            blk["allocations"].append([pid, req])
            blk["free"] -= req
            status = "Allocated"
            block_label = blk["id"]
            waste = blk["free"]
            event = f"{pid}({req}K) checked [{cand_str}] -> placed in {block_label}({before_free}K), leftover {waste}K"
        else:
            status = "Not Allocated"
            block_label = "-"
            waste = 0
            event = f"{pid}({req}K) failed: no suitable block among available memory"

        results.append({
            "pid": pid,
            "size": req,
            "block": block_label,
            "status": status,
            "remaining_in_block": waste,
        })

        snapshot = []
        for b in blocks:
            snapshot.append({
                "id": b["id"],
                "capacity": b["capacity"],
                "free": b["free"],
                "allocations": [list(x) for x in b["allocations"]],
            })
        steps.append({
            "step": step_num,
            "pid": pid,
            "size": req,
            "chosen_block": block_label,
            "status": status,
            "candidates": cand_str,
            "event": event,
            "blocks": snapshot,
        })

    total_memory = sum(block_sizes)
    used_memory = sum(p["size"] for p in results if p["status"] == "Allocated")
    total_free = total_memory - used_memory
    internal_frag = sum(b["free"] for b in blocks if b["allocations"])
    unallocated_procs = [r for r in results if r["status"] == "Not Allocated"]
    external_frag = sum(r["size"] for r in unallocated_procs if r["size"] <= total_free)
    allocated_count = len(results) - len(unallocated_procs)
    utilization = round((used_memory / total_memory * 100.0), 2) if total_memory > 0 else 0.0

    return {
        "algorithm": algorithm,
        "blocks": blocks,
        "results": results,
        "steps": steps,
        "total_memory": total_memory,
        "used_memory": used_memory,
        "total_free": total_free,
        "internal_frag": internal_frag,
        "external_frag": external_frag,
        "allocated_count": allocated_count,
        "unallocated_count": len(unallocated_procs),
        "utilization": utilization,
    }


def compare_all_memory(block_sizes, processes, dynamic_split=False):
    return {
        name: run_memory_allocation(name, block_sizes, processes, dynamic_split)
        for name in MEMORY_ALGORITHMS
    }
