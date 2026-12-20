def _item(tag, level, title, detail):
    return {"tag": tag, "level": level, "title": title, "detail": detail}


def advise_cpu(selected_algo, result, all_results, processes, quantum):
    insights = []
    best_wt_name = min(all_results, key=lambda k: all_results[k]["avg_waiting"])
    best_wt_val = all_results[best_wt_name]["avg_waiting"]
    best_rt_name = min(all_results, key=lambda k: all_results[k]["avg_response"])

    fcfs = all_results["FCFS"]
    sjf = all_results["SJF (Non-Preemptive)"]
    rr = all_results["Round Robin"]

    if selected_algo == best_wt_name:
        insights.append(_item(
            "OPTIMAL",
            "good",
            "Lowest Average Wait Achieved",
            f"{selected_algo} delivered the minimum average waiting time ({result['avg_waiting']} ms) across all six schedulers for this workload.",
        ))
    else:
        diff = round(result["avg_waiting"] - best_wt_val, 2)
        insights.append(_item(
            "GAP",
            "info",
            f"{best_wt_name} Saves {diff} ms Wait",
            f"{best_wt_name} outperformed {selected_algo} in average waiting time ({best_wt_val} ms vs {result['avg_waiting']} ms).",
        ))

    if selected_algo == "FCFS" and fcfs["avg_waiting"] > sjf["avg_waiting"] * 1.25:
        insights.append(_item(
            "BOTTLENECK",
            "warn",
            "Convoy Effect Detected",
            f"Long jobs at the head of the queue stalled shorter tasks, raising FCFS average wait to {fcfs['avg_waiting']} ms compared to {sjf['avg_waiting']} ms in SJF.",
        ))

    if selected_algo == "Round Robin":
        max_burst = max(p["burst"] for p in processes) if processes else 0
        if rr["avg_waiting"] < fcfs["avg_waiting"] and rr["context_switches"] > fcfs["context_switches"]:
            insights.append(_item(
                "TRADE-OFF",
                "warn",
                "Lower Wait vs Context-Switch Overhead",
                f"RR reduced wait vs FCFS ({rr['avg_waiting']} vs {fcfs['avg_waiting']} ms), but {rr['context_switches']} context switches (vs {fcfs['context_switches']}) added CPU switching overhead.",
            ))
        elif quantum >= max_burst and max_burst > 0:
            insights.append(_item(
                "QUANTUM",
                "warn",
                "Large Quantum Degraded to FCFS",
                f"With q={quantum} >= max burst ({max_burst}), every process finished in a single slice, making RR behave identically to FCFS.",
            ))
        elif rr["context_switches"] > len(processes) * 2:
            insights.append(_item(
                "OVERHEAD",
                "warn",
                "Frequent Slice Interruptions",
                f"Quantum q={quantum} triggered {rr['context_switches']} context switches; raising q slightly reduces overhead while keeping fairness.",
            ))

    if selected_algo in ("SRTF (Preemptive)", "Priority (Preemptive)"):
        if result["context_switches"] > len(processes):
            insights.append(_item(
                "PREEMPTION",
                "info",
                "Preemption Overhead vs Responsiveness",
                f"Dynamic interruptions generated {result['context_switches']} context switches while keeping average response down to {result['avg_response']} ms.",
            ))

    wait_vals = [r["waiting"] for r in result["rows"]]
    if wait_vals and result["avg_waiting"] > 0 and max(wait_vals) >= result["avg_waiting"] * 2.2:
        worst_p = max(result["rows"], key=lambda r: r["waiting"])
        if "Priority" in selected_algo or "SJF" in selected_algo or "SRTF" in selected_algo:
            insights.append(_item(
                "STARVATION",
                "alert",
                f"Starvation Risk on {worst_p['pid']}",
                f"{worst_p['pid']} waited {worst_p['waiting']} ms (over 2x average). Applying Aging prevents indefinite delay for low-priority or long tasks.",
            ))

    if best_rt_name != best_wt_name:
        insights.append(_item(
            "TIP",
            "tip",
            "Interactive vs Batch Trade-off",
            f"Use {best_rt_name} for fastest first response ({all_results[best_rt_name]['avg_response']} ms), or {best_wt_name} to minimize total waiting.",
        ))

    return insights[:4]


def advise_memory(selected_algo, result, all_results):
    insights = []
    best_alloc_name = max(
        all_results,
        key=lambda k: (all_results[k]["allocated_count"], -all_results[k]["internal_frag"]),
    )
    best_alloc = all_results[best_alloc_name]

    if result["unallocated_count"] == 0:
        insights.append(_item(
            "SUCCESS",
            "good",
            "Full Workload Allocated",
            f"{selected_algo} successfully placed all {result['allocated_count']} processes at {result['utilization']}% RAM utilization.",
        ))
    else:
        if result["external_frag"] > 0:
            insights.append(_item(
                "BOTTLENECK",
                "alert",
                "External Fragmentation Failure",
                f"{result['unallocated_count']} process(es) failed despite {result['total_free']} KB total free RAM because no single contiguous block was large enough.",
            ))
        else:
            insights.append(_item(
                "CAPACITY",
                "warn",
                "Insufficient Remaining RAM",
                f"{result['unallocated_count']} process(es) exceeded remaining available capacity ({result['total_free']} KB free).",
            ))

    if best_alloc_name != selected_algo and best_alloc["allocated_count"] > result["allocated_count"]:
        insights.append(_item(
            "ALTERNATIVE",
            "info",
            f"{best_alloc_name} Fits More Processes",
            f"{best_alloc_name} accommodated {best_alloc['allocated_count']} processes vs {result['allocated_count']} in {selected_algo} by preserving larger partitions.",
        ))

    if selected_algo == "Best Fit":
        insights.append(_item(
            "PROFILE",
            "tip",
            "Tight-Fit Fragmentation Trade-off",
            f"Best Fit kept immediate waste to {result['internal_frag']} KB, though tight matches can leave tiny holes that are hard to reuse.",
        ))
    elif selected_algo == "Worst Fit":
        insights.append(_item(
            "PROFILE",
            "warn",
            "Large Partition Consumption",
            f"Worst Fit consumed the biggest holes first, leaving {result['internal_frag']} KB unused inside allocated blocks and risking large-job rejections.",
        ))
    elif selected_algo == "First Fit":
        insights.append(_item(
            "PROFILE",
            "info",
            "Fast Allocation Lookup",
            f"First Fit minimizes search scan time by picking the earliest valid hole, leaving {result['internal_frag']} KB internal leftover.",
        ))

    return insights[:4]


def advise_paging(selected_algo, result, all_results):
    insights = []
    fifo = all_results["FIFO"]
    lru = all_results["LRU"]
    opt = all_results["Optimal"]

    if lru["faults"] < fifo["faults"]:
        insights.append(_item(
            "LOCALITY",
            "good",
            "LRU Exploited Locality of Reference",
            f"LRU lowered page faults vs FIFO ({lru['faults']} vs {fifo['faults']}) by keeping recently accessed pages resident in RAM.",
        ))
    elif fifo["faults"] < lru["faults"]:
        insights.append(_item(
            "PATTERN",
            "info",
            "Cyclic Access Pattern Detected",
            f"FIFO beat LRU ({fifo['faults']} vs {lru['faults']} faults) because the reference sequence cycled wider than available frames.",
        ))
    else:
        insights.append(_item(
            "PARITY",
            "info",
            "FIFO & LRU Tied on Sequence",
            f"Both FIFO and LRU produced {fifo['faults']} page faults on this reference string.",
        ))

    gap = result["faults"] - opt["faults"]
    if selected_algo == "Optimal":
        insights.append(_item(
            "BENCHMARK",
            "good",
            "Theoretical Lower Bound",
            f"Optimal reached the minimum possible faults ({opt['faults']}); since future knowledge is impossible in real OS kernels, it serves as a benchmark.",
        ))
    elif gap == 0:
        insights.append(_item(
            "IDEAL",
            "good",
            "Matched Theoretical Optimal",
            f"{selected_algo} achieved the exact same fault count as Optimal ({opt['faults']} faults).",
        ))
    else:
        insights.append(_item(
            "GAP",
            "tip",
            f"{gap} Fault(s) Above Optimal",
            f"{selected_algo} incurred {result['faults']} faults compared to Optimal's theoretical best of {opt['faults']}.",
        ))

    if result["fault_rate"] >= 70.0:
        insights.append(_item(
            "THRASHING",
            "alert",
            "High Fault Rate / Thrashing Risk",
            f"Fault rate hit {result['fault_rate']}% with {result['num_frames']} frame(s). Increasing frame count will sharply cut disk paging overhead.",
        ))

    return insights[:4]
