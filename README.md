
<div align="center">

# OS Scheduling & Memory Visualizer

**Interactive Operating Systems Algorithm Simulator, Live Queue Debugger & Bottleneck Advisor**

<p>
  <img src="https://img.shields.io/badge/Python-3.8+-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python 3.8+" />
  <img src="https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white" alt="HTML5" />
  <img src="https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white" alt="CSS3" />
  <img src="https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="JavaScript" />
  <img src="https://img.shields.io/badge/Dependencies-None-10B981?style=for-the-badge" alt="Zero Dependencies" />
  <img src="https://img.shields.io/badge/Mode-100%25_Offline-0F172A?style=for-the-badge" alt="Offline" />
  <img src="https://img.shields.io/badge/License-MIT-6366F1?style=for-the-badge" alt="MIT License" />
</p>

</div>



## Key Features

![CPU Scheduling](https://img.shields.io/badge/Module-CPU_Scheduling-2563EB?style=flat-square)
![Debugger](https://img.shields.io/badge/Feature-Per--Second_Debugger-4F46E5?style=flat-square)
![Memory](https://img.shields.io/badge/Module-Memory_Allocation-0891B2?style=flat-square)
![Paging](https://img.shields.io/badge/Module-Page_Replacement-059669?style=flat-square)
![Advisor](https://img.shields.io/badge/Bonus-Bottleneck_Advisor-D97706?style=flat-square)

### CPU Scheduling Simulator 
- Supports **FCFS**, **SJF (Non-Preemptive)**, **SRTF (Preemptive)**, **Priority (Non-Preemptive & Preemptive)** with optional **Aging** to prevent starvation, and **Round Robin (RR)** with configurable Time Quantum.
- Interactive **Gantt Chart Timeline**, live **CPU Core** status card, and real-time **Ready Queue (`HEAD -> TAIL`)** visualizer.
- Complete per-process metrics: **Completion**, **Turnaround**, **Waiting**, **Response Time**, **Context Switches**, and **CPU Utilization**.

### Per-Second Queue Debugger
- Step-by-step execution trace logging every single second (`t -> t+1`): active process, ready queue state with remaining burst times, arrivals, completions, preemptions, and quantum expirations.
- Click any row in the debug log to instantly scrub the visualization to that exact moment.

### Full Playback & Speed Controls
- `Play / Pause`, `Prev 1s`, `Next 1s`, `Reset`, and a dynamic **Speed Slider (`0.25x` – `4.00x`)** across all modules.

### Memory Allocation Simulator
- Visualizes **First Fit**, **Best Fit**, and **Worst Fit** contiguous partitioning strategies.
- Toggle **Dynamic Block Splitting**, track **Internal Waste**, **External Fragmentation**, and overall **Memory Utilization**.

### Page Replacement Visualizer
- Interactive **Page Frame Matrix** for **FIFO**, **LRU**, and **Optimal (Belady Benchmark)** policies.
- Color-coded **HIT** and **FAULT** indicators with evicted page tracking, hit/fault rates, and thrashing detection.

### Bottleneck Advisor (Smart Diagnostics)
- Context-aware diagnostic engine that automatically explains **why** an algorithm outperformed or underperformed (e.g., *Convoy Effect*, *Context-Switch Overhead*, *Starvation Risk*, *External Fragmentation*, or *Locality of Reference*).

### All-in-One Comparison & Auto-Recommend
- Side-by-side visual bar charts comparing all algorithms on the same workload.
- **Auto-Recommend** banner suggesting the optimal scheduler based on your goal (**Batch / Min Wait** vs **Interactive / Min Response**).

### Modern UI/UX
- Clean **Light & Dark Mode** toggle with persistent theme preference (`localStorage`).
- Smooth CSS micro-interactions, ripple effects, sliding tab indicator, **Random Workload Generator**, **Save/Load Scenarios**, **Quick Cheat Sheet Modal**, and **Print Report** support (`@media print`).



## Tech Stack & Architecture

This project runs **100% locally and offline** using Python's built-in standard library (`http.server`, `json`, `webbrowser`) — **no `pip install`, no external APIs, and no internet connection required.**

```text
os_simulator_web/
├── main.py              # Entry point — launches the local server & opens the browser
├── server.py            # Lightweight Python HTTP server & local JSON API routes
├── cpu_engine.py        # FCFS, SJF, SRTF, Priority (+ Aging), Round Robin logic
├── memory_engine.py     # First Fit, Best Fit, Worst Fit & fragmentation metrics
├── paging_engine.py     # FIFO, LRU, Optimal page replacement logic
├── advisor.py           # Rule-based Bottleneck Advisor diagnostic engine
├── .gitignore           # Excludes __pycache__/, *.pyc, and editor files
└── static/
    ├── index.html       # Single-page responsive dashboard layout
    ├── styles.css       # Modern CSS design system (Light & Dark themes)
    └── app.js           # Live debugger, playback loop, charts & UI state
```

### Local API Endpoints

| Endpoint | Method | Description |
| :--- | :---: | :--- |
| `/api/cpu` | `POST` | Runs the selected CPU scheduling algorithm, compares all 6, and returns timeline + advisor insights |
| `/api/memory` | `POST` | Executes memory allocation strategies and calculates internal/external fragmentation |
| `/api/paging` | `POST` | Simulates page replacement policies and returns the frame matrix + fault/hit statistics |


## Quick Start

### Prerequisites
- **Python 3.8 or higher** installed on your system.
- Any modern web browser (Chrome, Edge, Firefox, Safari).

### Running the Application

1. **Clone the repository:**
   ```bash
   git clone https://github.com/<your-username>/OS-Simulator.git
   cd OS-Simulator
   ```

2. **Start the simulator:**
   ```bash
   python main.py
   ```

3. Your default browser will automatically open at `http://127.0.0.1:8000` (if port `8000` is busy, an available port is chosen automatically and printed in the terminal).

---

## Algorithms Overview

### CPU Scheduling

| Algorithm | Preemptive | Strengths | Trade-offs |
| :--- | :---: | :--- | :--- |
| **FCFS** | No | Simple & fair by arrival order | Suffers from the **Convoy Effect** |
| **SJF** | No | Optimal average wait for non-preemptive | Requires knowing burst time; long jobs may starve |
| **SRTF** | Yes | Lowest possible average waiting time | Higher context-switch overhead; starvation risk |
| **Priority** | Both | Ensures critical jobs execute first | Low-priority starvation (mitigated via **Aging**) |
| **Round Robin** | Yes | Fair CPU sharing & fast response time | Small `q` adds switch overhead; large `q` mimics FCFS |

### Memory Allocation

| Strategy | Rule | Best For | Trade-off |
| :--- | :--- | :--- | :--- |
| **First Fit** | First free block large enough | Speed / low search time | Leaves scattered holes near memory start |
| **Best Fit** | Smallest free block large enough | Preserving large blocks | Can create tiny unusable leftover fragments |
| **Worst Fit** | Largest available free block | Larger remaining holes | Consumes huge partitions quickly |

### Page Replacement

| Policy | Eviction Rule | Strengths | Trade-offs |
| :--- | :--- | :--- | :--- |
| **FIFO** | Oldest loaded page | Very easy to implement | Vulnerable to *Belady's Anomaly* |
| **LRU** | Least recently used page | Leverages *Locality of Reference* | Higher tracking cost in real hardware |
| **Optimal** | Furthest future use | Theoretical minimum page faults | Requires future knowledge (benchmark only) |


## Core Formulas

- **Turnaround Time (TAT)** $= \text{Completion Time} - \text{Arrival Time}$

- **Waiting Time (WT)** $= \text{Turnaround Time} - \text{Burst Time}$

- **Response Time (RT)** $= \text{First CPU Start Time} - \text{Arrival Time}$

- **CPU Utilization** $= \left(\dfrac{\sum \text{Burst Time}}{\text{Total Elapsed Time}}\right) \times 100\%$


