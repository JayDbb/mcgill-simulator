# PERF-504: Clean measurement window

The Intel numbers so far were taken while other programs used 40 to 85% of the GPU (most likely our own agents' Chrome sessions). Done when: with no agent running (uptime under 2 and the GPU idle: check with the tool's otherGpu field), the performance tools are run on the Intel iGPU and the NVIDIA at 720p and 1080p for High, Medium and Low, the spawn, lawn, libraries, flight at 100 and 250 m and the 10-minute route, and the results replace the contended ones in data/reports/performance.md with the real load and GPU share recorded.
