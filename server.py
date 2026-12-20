import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from cpu_engine import (
    compare_all_cpu,
    sweep_round_robin_quantum,
    predict_exponential_averaging,
)
from memory_engine import compare_all_memory
from paging_engine import compare_all_paging
from advisor import advise_cpu, advise_memory, advise_paging


STATIC_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")

CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".svg": "image/svg+xml",
    ".json": "application/json; charset=utf-8",
}


class SimulatorHandler(BaseHTTPRequestHandler):
    def log_message(self, format_str, *args):
        return

    def _send_json(self, payload, status=200):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self):
        length = int(self.headers.get("Content-Length", 0))
        raw = self.rfile.read(length) if length > 0 else b"{}"
        return json.loads(raw.decode("utf-8"))

    def do_GET(self):
        path = self.path.split("?")[0]
        rel = "index.html" if path == "/" else path.lstrip("/")
        safe_path = os.path.normpath(os.path.join(STATIC_DIR, rel))
        if not safe_path.startswith(STATIC_DIR) or not os.path.isfile(safe_path):
            self.send_error(404, "Not Found")
            return
        ext = os.path.splitext(safe_path)[1].lower()
        ctype = CONTENT_TYPES.get(ext, "application/octet-stream")
        with open(safe_path, "rb") as fh:
            data = fh.read()
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        try:
            data = self._read_json()

            if self.path == "/api/cpu":
                algo = data["algorithm"]
                quantum = int(data.get("quantum", 4))
                aging_enabled = bool(data.get("aging_enabled", False))
                aging_step = int(data.get("aging_step", 2))
                processes = [
                    {
                        "pid": str(p["pid"]).strip(),
                        "arrival": int(p["arrival"]),
                        "burst": int(p["burst"]),
                        "priority": int(p.get("priority", 1)),
                    }
                    for p in data["processes"]
                ]
                if not processes or quantum <= 0 or aging_step <= 0:
                    raise ValueError("Invalid CPU inputs")
                all_res = compare_all_cpu(processes, quantum, aging_enabled, aging_step)
                selected = all_res[algo]
                summary = {
                    k: {
                        "avg_waiting": v["avg_waiting"],
                        "avg_turnaround": v["avg_turnaround"],
                        "avg_response": v["avg_response"],
                        "context_switches": v["context_switches"],
                        "cpu_utilization": v["cpu_utilization"],
                    }
                    for k, v in all_res.items()
                }
                best_interactive = min(all_res, key=lambda k: all_res[k]["avg_response"])
                best_batch = min(all_res, key=lambda k: (all_res[k]["avg_waiting"], all_res[k]["avg_turnaround"]))
                advisor_items = advise_cpu(algo, selected, all_res, processes, quantum)
                compare_advisor = advise_cpu(best_batch, all_res[best_batch], all_res, processes, quantum)
                self._send_json({
                    "selected": selected,
                    "comparison": summary,
                    "recommendations": {
                        "interactive": {
                            "algo": best_interactive,
                            "metric": f"{all_res[best_interactive]['avg_response']} ms avg response",
                        },
                        "batch": {
                            "algo": best_batch,
                            "metric": f"{all_res[best_batch]['avg_waiting']} ms avg wait",
                        },
                    },
                    "advisor": advisor_items,
                    "compare_advisor": compare_advisor,
                })
                return

            if self.path == "/api/quantum-sweep":
                processes = [
                    {
                        "pid": str(p["pid"]).strip(),
                        "arrival": int(p["arrival"]),
                        "burst": int(p["burst"]),
                        "priority": int(p.get("priority", 1)),
                    }
                    for p in data["processes"]
                ]
                if not processes:
                    raise ValueError("No processes supplied")
                sweep = sweep_round_robin_quantum(processes)
                self._send_json({"points": sweep})
                return

            if self.path == "/api/burst-predict":
                actuals = [float(x) for x in data["actuals"]]
                tau0 = float(data.get("tau0", 10.0))
                alpha = float(data.get("alpha", 0.5))
                if not actuals or not (0.0 <= alpha <= 1.0):
                    raise ValueError("Invalid burst prediction inputs")
                res = predict_exponential_averaging(actuals, tau0, alpha)
                self._send_json(res)
                return

            if self.path == "/api/memory":
                algo = data["algorithm"]
                blocks = [int(b) for b in data["blocks"]]
                dynamic_split = bool(data.get("dynamic_split", False))
                processes = [
                    {"pid": str(p["pid"]).strip(), "size": int(p["size"])}
                    for p in data["processes"]
                ]
                if not blocks or not processes:
                    raise ValueError("Invalid memory inputs")
                all_res = compare_all_memory(blocks, processes, dynamic_split)
                selected = all_res[algo]
                summary = {
                    k: {
                        "allocated_count": v["allocated_count"],
                        "unallocated_count": v["unallocated_count"],
                        "utilization": v["utilization"],
                        "internal_frag": v["internal_frag"],
                        "external_frag": v["external_frag"],
                    }
                    for k, v in all_res.items()
                }
                advisor_items = advise_memory(algo, selected, all_res)
                best_mem = max(
                    all_res,
                    key=lambda k: (all_res[k]["allocated_count"], -all_res[k]["internal_frag"]),
                )
                compare_advisor = advise_memory(best_mem, all_res[best_mem], all_res)
                self._send_json({
                    "selected": selected,
                    "comparison": summary,
                    "advisor": advisor_items,
                    "compare_advisor": compare_advisor,
                })
                return

            if self.path == "/api/paging":
                algo = data["algorithm"]
                pages = [int(x) for x in data["pages"]]
                frames = int(data["frames"])
                if not pages or frames <= 0:
                    raise ValueError("Invalid paging inputs")
                all_res = compare_all_paging(pages, frames)
                selected = all_res[algo]
                summary = {
                    k: {
                        "faults": v["faults"],
                        "hits": v["hits"],
                        "fault_rate": v["fault_rate"],
                        "hit_rate": v["hit_rate"],
                    }
                    for k, v in all_res.items()
                }
                advisor_items = advise_paging(algo, selected, all_res)
                best_pg = min(all_res, key=lambda k: all_res[k]["faults"])
                compare_advisor = advise_paging(best_pg, all_res[best_pg], all_res)
                self._send_json({
                    "selected": selected,
                    "comparison": summary,
                    "advisor": advisor_items,
                    "compare_advisor": compare_advisor,
                })
                return

            self._send_json({"error": "Endpoint not found"}, status=404)
        except Exception as exc:
            self._send_json({"error": str(exc)}, status=400)


def create_server(host="127.0.0.1", port=8000):
    return ThreadingHTTPServer((host, port), SimulatorHandler)
