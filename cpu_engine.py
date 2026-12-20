from collections import deque


def finalize_cpu_metrics(processes, gantt, completion, first_start, timeline):
    merged = []
    for pid, start, end in gantt:
        if end <= start:
            continue
        if merged and merged[-1][0] == pid and merged[-1][2] == start:
            merged[-1] = (pid, merged[-1][1], end)
        else:
            merged.append((pid, start, end))

    rows = []
    total_wt = 0
    total_tat = 0
    total_rt = 0
    total_burst = 0

    for p in processes:
        pid = p["pid"]
        arr = p["arrival"]
        burst = p["burst"]
        comp = completion[pid]
        tat = comp - arr
        wt = tat - burst
        rt = first_start[pid] - arr
        total_wt += wt
        total_tat += tat
        total_rt += rt
        total_burst += burst
        rows.append({
            "pid": pid,
            "arrival": arr,
            "burst": burst,
            "priority": p["priority"],
            "completion": comp,
            "turnaround": tat,
            "waiting": wt,
            "response": rt,
        })

    n = len(processes)
    total_time = gantt[-1][2] if gantt else 0
    non_idle_blocks = [b for b in gantt if b[0] != "IDLE"]
    switches = max(0, len(non_idle_blocks) - 1)
    cpu_util = (total_burst / total_time * 100.0) if total_time > 0 else 0.0

    return {
        "gantt": gantt,
        "merged_gantt": merged,
        "rows": rows,
        "timeline": timeline,
        "avg_waiting": round(total_wt / n, 2) if n else 0.0,
        "avg_turnaround": round(total_tat / n, 2) if n else 0.0,
        "avg_response": round(total_rt / n, 2) if n else 0.0,
        "context_switches": switches,
        "cpu_utilization": round(cpu_util, 2),
        "total_time": total_time,
    }


def _append_gantt_tick(gantt, pid, time_val):
    if gantt and gantt[-1][0] == pid and gantt[-1][2] == time_val:
        gantt[-1] = (pid, gantt[-1][1], time_val + 1)
    else:
        gantt.append((pid, time_val, time_val + 1))


def run_fcfs(processes):
    indexed = {p["pid"]: i for i, p in enumerate(processes)}
    rem = {p["pid"]: p["burst"] for p in processes}
    first_start = {p["pid"]: None for p in processes}
    completion = {}
    gantt = []
    timeline = []
    queue = deque()
    current = None
    finished = 0
    n = len(processes)
    time_val = 0

    arrivals_by_t = {}
    for p in sorted(processes, key=lambda x: (x["arrival"], indexed[x["pid"]])):
        arrivals_by_t.setdefault(p["arrival"], []).append(p)

    while finished < n:
        arrived_now = arrivals_by_t.get(time_val, [])
        for p in arrived_now:
            queue.append(p)

        events = []
        if arrived_now:
            events.append("Arrived: " + ", ".join(p["pid"] for p in arrived_now))

        if current is None and queue:
            current = queue.popleft()
            if first_start[current["pid"]] is None:
                first_start[current["pid"]] = time_val
            events.append(f"Dispatched {current['pid']} from queue head")

        if current is None:
            _append_gantt_tick(gantt, "IDLE", time_val)
            events.append("CPU Idle (ready queue empty)")
            timeline.append({
                "time": time_val,
                "end_time": time_val + 1,
                "arrivals": [p["pid"] for p in arrived_now],
                "running": "IDLE",
                "running_rem": 0,
                "ready_queue": [],
                "completed": [],
                "event": " | ".join(events),
                "gantt_snapshot": [list(b) for b in gantt],
            })
            time_val += 1
            continue

        pid = current["pid"]
        _append_gantt_tick(gantt, pid, time_val)
        rem[pid] -= 1
        completed_now = []
        if rem[pid] == 0:
            completion[pid] = time_val + 1
            completed_now.append(pid)
            finished += 1
            events.append(f"{pid} completed at t={time_val + 1}")
            current = None
        else:
            events.append(f"Running {pid} (rem={rem[pid]})")

        q_view = [f"{p['pid']}({rem[p['pid']]})" for p in queue]
        timeline.append({
            "time": time_val,
            "end_time": time_val + 1,
            "arrivals": [p["pid"] for p in arrived_now],
            "running": pid,
            "running_rem": rem[pid],
            "ready_queue": q_view,
            "completed": completed_now,
            "event": " | ".join(events),
            "gantt_snapshot": [list(b) for b in gantt],
        })
        time_val += 1

    return finalize_cpu_metrics(processes, gantt, completion, first_start, timeline)


def run_sjf_non_preemptive(processes):
    indexed = {p["pid"]: i for i, p in enumerate(processes)}
    rem = {p["pid"]: p["burst"] for p in processes}
    first_start = {p["pid"]: None for p in processes}
    completion = {}
    gantt = []
    timeline = []
    ready = []
    current = None
    finished = 0
    n = len(processes)
    time_val = 0

    arrivals_by_t = {}
    for p in sorted(processes, key=lambda x: (x["arrival"], indexed[x["pid"]])):
        arrivals_by_t.setdefault(p["arrival"], []).append(p)

    while finished < n:
        arrived_now = arrivals_by_t.get(time_val, [])
        for p in arrived_now:
            ready.append(p)

        events = []
        if arrived_now:
            events.append("Arrived: " + ", ".join(p["pid"] for p in arrived_now))

        if current is None and ready:
            ready.sort(key=lambda x: (x["burst"], x["arrival"], indexed[x["pid"]]))
            current = ready.pop(0)
            if first_start[current["pid"]] is None:
                first_start[current["pid"]] = time_val
            events.append(f"Selected shortest job {current['pid']} (burst={current['burst']})")

        ready.sort(key=lambda x: (x["burst"], x["arrival"], indexed[x["pid"]]))

        if current is None:
            _append_gantt_tick(gantt, "IDLE", time_val)
            events.append("CPU Idle (waiting for arrivals)")
            timeline.append({
                "time": time_val,
                "end_time": time_val + 1,
                "arrivals": [p["pid"] for p in arrived_now],
                "running": "IDLE",
                "running_rem": 0,
                "ready_queue": [],
                "completed": [],
                "event": " | ".join(events),
                "gantt_snapshot": [list(b) for b in gantt],
            })
            time_val += 1
            continue

        pid = current["pid"]
        _append_gantt_tick(gantt, pid, time_val)
        rem[pid] -= 1
        completed_now = []
        if rem[pid] == 0:
            completion[pid] = time_val + 1
            completed_now.append(pid)
            finished += 1
            events.append(f"{pid} completed at t={time_val + 1}")
            current = None
        else:
            events.append(f"Running {pid} (rem={rem[pid]})")

        q_view = [f"{p['pid']}({rem[p['pid']]})" for p in ready]
        timeline.append({
            "time": time_val,
            "end_time": time_val + 1,
            "arrivals": [p["pid"] for p in arrived_now],
            "running": pid,
            "running_rem": rem[pid],
            "ready_queue": q_view,
            "completed": completed_now,
            "event": " | ".join(events),
            "gantt_snapshot": [list(b) for b in gantt],
        })
        time_val += 1

    return finalize_cpu_metrics(processes, gantt, completion, first_start, timeline)


def run_srtf(processes):
    indexed = {p["pid"]: i for i, p in enumerate(processes)}
    rem = {p["pid"]: p["burst"] for p in processes}
    first_start = {p["pid"]: None for p in processes}
    completion = {}
    gantt = []
    timeline = []
    ready = []
    current_pid = None
    finished = 0
    n = len(processes)
    time_val = 0

    arrivals_by_t = {}
    for p in sorted(processes, key=lambda x: (x["arrival"], indexed[x["pid"]])):
        arrivals_by_t.setdefault(p["arrival"], []).append(p)

    while finished < n:
        arrived_now = arrivals_by_t.get(time_val, [])
        for p in arrived_now:
            ready.append(p)

        events = []
        if arrived_now:
            events.append("Arrived: " + ", ".join(p["pid"] for p in arrived_now))

        candidates = [p for p in ready if rem[p["pid"]] > 0]
        if not candidates:
            _append_gantt_tick(gantt, "IDLE", time_val)
            current_pid = None
            events.append("CPU Idle (ready queue empty)")
            timeline.append({
                "time": time_val,
                "end_time": time_val + 1,
                "arrivals": [p["pid"] for p in arrived_now],
                "running": "IDLE",
                "running_rem": 0,
                "ready_queue": [],
                "completed": [],
                "event": " | ".join(events),
                "gantt_snapshot": [list(b) for b in gantt],
            })
            time_val += 1
            continue

        chosen = min(
            candidates,
            key=lambda p: (
                rem[p["pid"]],
                0 if p["pid"] == current_pid else 1,
                p["arrival"],
                indexed[p["pid"]],
            ),
        )
        pid = chosen["pid"]

        if current_pid is not None and current_pid != pid and rem[current_pid] > 0:
            events.append(f"Preempted {current_pid}(rem={rem[current_pid]}) by {pid}(rem={rem[pid]})")
        elif current_pid != pid:
            events.append(f"Selected {pid} (shortest rem={rem[pid]})")

        current_pid = pid
        if first_start[pid] is None:
            first_start[pid] = time_val

        _append_gantt_tick(gantt, pid, time_val)
        rem[pid] -= 1
        completed_now = []
        if rem[pid] == 0:
            completion[pid] = time_val + 1
            completed_now.append(pid)
            finished += 1
            events.append(f"{pid} completed at t={time_val + 1}")
        else:
            events.append(f"Running {pid} (rem={rem[pid]})")

        waiting_list = sorted(
            [p for p in candidates if p["pid"] != pid and rem[p["pid"]] > 0],
            key=lambda p: (rem[p["pid"]], p["arrival"], indexed[p["pid"]]),
        )
        q_view = [f"{p['pid']}({rem[p['pid']]})" for p in waiting_list]

        timeline.append({
            "time": time_val,
            "end_time": time_val + 1,
            "arrivals": [p["pid"] for p in arrived_now],
            "running": pid,
            "running_rem": rem[pid],
            "ready_queue": q_view,
            "completed": completed_now,
            "event": " | ".join(events),
            "gantt_snapshot": [list(b) for b in gantt],
        })

        if rem[pid] == 0:
            current_pid = None
        time_val += 1

    return finalize_cpu_metrics(processes, gantt, completion, first_start, timeline)


def run_priority_non_preemptive(processes, aging_enabled=False, aging_step=2):
    indexed = {p["pid"]: i for i, p in enumerate(processes)}
    rem = {p["pid"]: p["burst"] for p in processes}
    eff_prio = {p["pid"]: p["priority"] for p in processes}
    wait_streak = {p["pid"]: 0 for p in processes}
    first_start = {p["pid"]: None for p in processes}
    completion = {}
    gantt = []
    timeline = []
    ready = []
    current = None
    finished = 0
    n = len(processes)
    time_val = 0

    arrivals_by_t = {}
    for p in sorted(processes, key=lambda x: (x["arrival"], indexed[x["pid"]])):
        arrivals_by_t.setdefault(p["arrival"], []).append(p)

    while finished < n:
        arrived_now = arrivals_by_t.get(time_val, [])
        for p in arrived_now:
            ready.append(p)

        events = []
        if arrived_now:
            events.append("Arrived: " + ", ".join(p["pid"] for p in arrived_now))

        if current is None and ready:
            ready.sort(key=lambda x: (eff_prio[x["pid"]], x["arrival"], indexed[x["pid"]]))
            current = ready.pop(0)
            wait_streak[current["pid"]] = 0
            if first_start[current["pid"]] is None:
                first_start[current["pid"]] = time_val
            events.append(f"Selected highest priority {current['pid']} (P={eff_prio[current['pid']]})")

        ready.sort(key=lambda x: (eff_prio[x["pid"]], x["arrival"], indexed[x["pid"]]))

        if current is None:
            _append_gantt_tick(gantt, "IDLE", time_val)
            events.append("CPU Idle (ready queue empty)")
            timeline.append({
                "time": time_val,
                "end_time": time_val + 1,
                "arrivals": [p["pid"] for p in arrived_now],
                "running": "IDLE",
                "running_rem": 0,
                "ready_queue": [],
                "completed": [],
                "event": " | ".join(events),
                "gantt_snapshot": [list(b) for b in gantt],
            })
            time_val += 1
            continue

        pid = current["pid"]
        _append_gantt_tick(gantt, pid, time_val)
        rem[pid] -= 1
        completed_now = []

        if aging_enabled and aging_step > 0:
            boosted = []
            for p in ready:
                wp = p["pid"]
                wait_streak[wp] += 1
                if wait_streak[wp] >= aging_step and eff_prio[wp] > 0:
                    eff_prio[wp] -= 1
                    wait_streak[wp] = 0
                    boosted.append(f"{wp}->P{eff_prio[wp]}")
            if boosted:
                events.append("Aging: " + ", ".join(boosted))

        if rem[pid] == 0:
            completion[pid] = time_val + 1
            completed_now.append(pid)
            finished += 1
            events.append(f"{pid} completed at t={time_val + 1}")
            current = None
        else:
            events.append(f"Running {pid} (P={eff_prio[pid]}, rem={rem[pid]})")

        q_view = [f"{p['pid']}(P{eff_prio[p['pid']]},{rem[p['pid']]})" for p in ready]
        timeline.append({
            "time": time_val,
            "end_time": time_val + 1,
            "arrivals": [p["pid"] for p in arrived_now],
            "running": pid,
            "running_rem": rem[pid],
            "ready_queue": q_view,
            "completed": completed_now,
            "event": " | ".join(events),
            "gantt_snapshot": [list(b) for b in gantt],
        })
        time_val += 1

    return finalize_cpu_metrics(processes, gantt, completion, first_start, timeline)


def run_priority_preemptive(processes, aging_enabled=False, aging_step=2):
    indexed = {p["pid"]: i for i, p in enumerate(processes)}
    eff_prio = {p["pid"]: p["priority"] for p in processes}
    wait_streak = {p["pid"]: 0 for p in processes}
    rem = {p["pid"]: p["burst"] for p in processes}
    first_start = {p["pid"]: None for p in processes}
    completion = {}
    gantt = []
    timeline = []
    ready = []
    current_pid = None
    finished = 0
    n = len(processes)
    time_val = 0

    arrivals_by_t = {}
    for p in sorted(processes, key=lambda x: (x["arrival"], indexed[x["pid"]])):
        arrivals_by_t.setdefault(p["arrival"], []).append(p)

    while finished < n:
        arrived_now = arrivals_by_t.get(time_val, [])
        for p in arrived_now:
            ready.append(p)

        events = []
        if arrived_now:
            events.append("Arrived: " + ", ".join(p["pid"] for p in arrived_now))

        candidates = [p for p in ready if rem[p["pid"]] > 0]
        if not candidates:
            _append_gantt_tick(gantt, "IDLE", time_val)
            current_pid = None
            events.append("CPU Idle (ready queue empty)")
            timeline.append({
                "time": time_val,
                "end_time": time_val + 1,
                "arrivals": [p["pid"] for p in arrived_now],
                "running": "IDLE",
                "running_rem": 0,
                "ready_queue": [],
                "completed": [],
                "event": " | ".join(events),
                "gantt_snapshot": [list(b) for b in gantt],
            })
            time_val += 1
            continue

        chosen = min(
            candidates,
            key=lambda p: (
                eff_prio[p["pid"]],
                0 if p["pid"] == current_pid else 1,
                p["arrival"],
                indexed[p["pid"]],
            ),
        )
        pid = chosen["pid"]
        wait_streak[pid] = 0

        if current_pid is not None and current_pid != pid and rem[current_pid] > 0:
            events.append(f"Preempted {current_pid}(P{eff_prio[current_pid]}) by {pid}(P{eff_prio[pid]})")
        elif current_pid != pid:
            events.append(f"Selected {pid} (P={eff_prio[pid]})")

        current_pid = pid
        if first_start[pid] is None:
            first_start[pid] = time_val

        _append_gantt_tick(gantt, pid, time_val)
        rem[pid] -= 1
        completed_now = []

        if aging_enabled and aging_step > 0:
            boosted = []
            for p in candidates:
                wp = p["pid"]
                if wp == pid or rem[wp] <= 0:
                    continue
                wait_streak[wp] += 1
                if wait_streak[wp] >= aging_step and eff_prio[wp] > 0:
                    eff_prio[wp] -= 1
                    wait_streak[wp] = 0
                    boosted.append(f"{wp}->P{eff_prio[wp]}")
            if boosted:
                events.append("Aging: " + ", ".join(boosted))

        if rem[pid] == 0:
            completion[pid] = time_val + 1
            completed_now.append(pid)
            finished += 1
            events.append(f"{pid} completed at t={time_val + 1}")
        else:
            events.append(f"Running {pid} (P={eff_prio[pid]}, rem={rem[pid]})")

        waiting_list = sorted(
            [p for p in candidates if p["pid"] != pid and rem[p["pid"]] > 0],
            key=lambda p: (eff_prio[p["pid"]], p["arrival"], indexed[p["pid"]]),
        )
        q_view = [f"{p['pid']}(P{eff_prio[p['pid']]},{rem[p['pid']]})" for p in waiting_list]

        timeline.append({
            "time": time_val,
            "end_time": time_val + 1,
            "arrivals": [p["pid"] for p in arrived_now],
            "running": pid,
            "running_rem": rem[pid],
            "ready_queue": q_view,
            "completed": completed_now,
            "event": " | ".join(events),
            "gantt_snapshot": [list(b) for b in gantt],
        })

        if rem[pid] == 0:
            current_pid = None
        time_val += 1

    return finalize_cpu_metrics(processes, gantt, completion, first_start, timeline)


def run_round_robin(processes, quantum):
    indexed = {p["pid"]: i for i, p in enumerate(processes)}
    rem = {p["pid"]: p["burst"] for p in processes}
    first_start = {p["pid"]: None for p in processes}
    completion = {}
    gantt = []
    timeline = []
    queue = deque()
    current = None
    slice_used = 0
    block_start = 0
    finished = 0
    n = len(processes)
    time_val = 0

    arrivals_by_t = {}
    for p in sorted(processes, key=lambda x: (x["arrival"], indexed[x["pid"]])):
        arrivals_by_t.setdefault(p["arrival"], []).append(p)

    for p in arrivals_by_t.get(0, []):
        queue.append(p)

    while finished < n:
        arrived_at_t = arrivals_by_t.get(time_val, []) if time_val == 0 else []
        events = []
        if arrived_at_t:
            events.append("Arrived: " + ", ".join(p["pid"] for p in arrived_at_t))

        if current is None and queue:
            current = queue.popleft()
            slice_used = 0
            block_start = time_val
            if first_start[current["pid"]] is None:
                first_start[current["pid"]] = time_val
            events.append(f"Dispatched {current['pid']} (q={quantum})")

        if current is None:
            _append_gantt_tick(gantt, "IDLE", time_val)
            events.append("CPU Idle (queue empty)")
            next_arrivals = arrivals_by_t.get(time_val + 1, [])
            for p in next_arrivals:
                queue.append(p)
            timeline.append({
                "time": time_val,
                "end_time": time_val + 1,
                "arrivals": [p["pid"] for p in arrived_at_t],
                "running": "IDLE",
                "running_rem": 0,
                "ready_queue": [f"{p['pid']}({rem[p['pid']]})" for p in queue],
                "completed": [],
                "event": " | ".join(events),
                "gantt_snapshot": [list(b) for b in gantt],
            })
            time_val += 1
            continue

        pid = current["pid"]
        rem[pid] -= 1
        slice_used += 1
        completed_now = []

        live_gantt = [list(b) for b in gantt] + [[pid, block_start, time_val + 1]]

        next_arrivals = arrivals_by_t.get(time_val + 1, [])
        for p in next_arrivals:
            queue.append(p)

        if next_arrivals:
            events.append("Next arrivals@t=" + str(time_val + 1) + ": " + ", ".join(p["pid"] for p in next_arrivals))

        if rem[pid] == 0:
            gantt.append((pid, block_start, time_val + 1))
            completion[pid] = time_val + 1
            completed_now.append(pid)
            finished += 1
            events.append(f"{pid} completed at t={time_val + 1}")
            current = None
            slice_used = 0
        elif slice_used == quantum:
            gantt.append((pid, block_start, time_val + 1))
            queue.append(current)
            events.append(f"{pid} slice {slice_used}/{quantum} expired -> moved to queue tail (rem={rem[pid]})")
            current = None
            slice_used = 0
        else:
            events.append(f"Running {pid} (slice {slice_used}/{quantum}, rem={rem[pid]})")

        q_view = [f"{p['pid']}({rem[p['pid']]})" for p in queue]
        timeline.append({
            "time": time_val,
            "end_time": time_val + 1,
            "arrivals": [p["pid"] for p in arrived_at_t] if time_val == 0 else [p["pid"] for p in arrivals_by_t.get(time_val, [])],
            "running": pid,
            "running_rem": rem[pid],
            "ready_queue": q_view,
            "completed": completed_now,
            "event": " | ".join(events),
            "gantt_snapshot": live_gantt,
        })
        time_val += 1

    return finalize_cpu_metrics(processes, gantt, completion, first_start, timeline)


def sweep_round_robin_quantum(processes, quantums=None):
    if quantums is None:
        quantums = [1, 2, 3, 4, 6, 8, 12, 24]
    out = []
    for q in quantums:
        if q <= 0:
            continue
        res = run_round_robin(processes, q)
        out.append({
            "quantum": q,
            "avg_waiting": res["avg_waiting"],
            "avg_turnaround": res["avg_turnaround"],
            "avg_response": res["avg_response"],
            "context_switches": res["context_switches"],
        })
    return out


def predict_exponential_averaging(actual_bursts, tau0=10.0, alpha=0.5):
    points = []
    tau = float(tau0)
    for idx, actual in enumerate(actual_bursts):
        points.append({
            "n": idx,
            "actual": round(float(actual), 2),
            "predicted": round(tau, 2),
        })
        tau = alpha * float(actual) + (1.0 - alpha) * tau
    next_pred = round(tau, 2)
    return {
        "points": points,
        "next_prediction": next_pred,
        "alpha": round(float(alpha), 2),
        "tau0": round(float(tau0), 2),
    }


CPU_ALGORITHMS = [
    "FCFS",
    "SJF (Non-Preemptive)",
    "SRTF (Preemptive)",
    "Priority (Non-Preemptive)",
    "Priority (Preemptive)",
    "Round Robin",
]


def run_cpu_algorithm(name, processes, quantum=4, aging_enabled=False, aging_step=2):
    if name == "FCFS":
        return run_fcfs(processes)
    if name == "SJF (Non-Preemptive)":
        return run_sjf_non_preemptive(processes)
    if name == "SRTF (Preemptive)":
        return run_srtf(processes)
    if name == "Priority (Non-Preemptive)":
        return run_priority_non_preemptive(processes, aging_enabled, aging_step)
    if name == "Priority (Preemptive)":
        return run_priority_preemptive(processes, aging_enabled, aging_step)
    if name == "Round Robin":
        return run_round_robin(processes, quantum)
    raise ValueError(f"Unknown algorithm: {name}")


def compare_all_cpu(processes, quantum=4, aging_enabled=False, aging_step=2):
    return {
        name: run_cpu_algorithm(name, processes, quantum, aging_enabled, aging_step)
        for name in CPU_ALGORITHMS
    }
