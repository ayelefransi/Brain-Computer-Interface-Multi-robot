<div align="center">

#  BCI Multi-Robot Strategic Consensus System

**A research-grade human-swarm interaction framework combining Brain-Computer Interfaces, Multi-Agent Reinforcement Learning, and Byzantine Fault Tolerant consensus for multi-robot strategy coordination.**

[![ROS](https://img.shields.io/badge/ROS-Melodic-blue)](http://wiki.ros.org/melodic)
[![Gazebo](https://img.shields.io/badge/Gazebo-9-orange)](http://gazebosim.org/)
[![PyTorch](https://img.shields.io/badge/PyTorch-2.0+-red)](https://pytorch.org/)
[![React](https://img.shields.io/badge/React-18-61dafb)](https://react.dev/)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED)](https://www.docker.com/)

</div>

---

##  Table of Contents

- [Overview](#overview)
- [Problem Statement](#problem-statement)
- [System Architecture](#system-architecture)
- [Core Components](#core-components)
- [Research-Grade Features](#research-grade-features)
- [Technology Stack](#technology-stack)
- [Directory Structure](#directory-structure)
- [Setup & Installation](#setup--installation)
- [Usage Guide](#usage-guide)
- [Video Demo](#video-demo)

---

## Overview

This project implements an advanced **human-swarm teaming** system where a human operator collaborates with a team of autonomous robots through a **Brain-Computer Interface (BCI)**. The system is built around the RoboCup Middle Size League (MSL) format — 5 omnidirectional robots playing autonomous soccer — but the architecture generalizes to any multi-agent coordination problem.

The key innovation is a **three-layer decision architecture** that blends human intent, AI strategy suggestions, and distributed robot consensus into a unified action pipeline:

```
EEG Signal → Intent Classifier → Hybrid α Blending → Consensus Layer → Robot Execution
                                        ↑
                              MARL Policy Network
```

---

## Problem Statement

In distributed multi-robot systems, each robot maintains its own **world model** based on noisy, incomplete sensor data. These independent models inevitably diverge, causing robots to disagree on the current game state and select **conflicting strategies**. For example:

- Robot 1 believes the ball is in our half → selects "Defend"
- Robot 3 believes we have possession → selects "Attack"
- Robot 5 has corrupted sensor data → selects a random strategy

Without a coordination mechanism, the swarm fragments into incoherent individual behaviors instead of executing a cohesive team strategy. This project solves this with three complementary approaches:

1. **Human-in-the-Loop via BCI**: A human operator with a global view can override conflicting decisions using brain signals (P300 or SSVEP paradigms).
2. **AI Strategy Selection via MARL**: When the human's EEG signal confidence is low, a trained neural network suggests strategies.
3. **Distributed Consensus**: Before any robot acts, a Byzantine Fault Tolerant voting protocol ensures swarm-wide agreement.

---

## System Architecture

The system follows a **layered microservices architecture**, with each layer running as an independent ROS node communicating via publish/subscribe topics:

```
┌──────────────────────────────────────────────────────────────────────┐
│                        HOST MACHINE (Windows)                       │
│                                                                     │
│  ┌─────────────────┐    WebSocket (9090)    ┌────────────────────┐  │
│  │  React Dashboard │◄─────────────────────►│  Docker Container  │  │
│  │  (Vite + React)  │   rosbridge_server     │  (Ubuntu 18.04)   │  │
│  │                  │                        │                    │  │
│  │  • Field Radar   │                        │  ┌──────────────┐ │  │
│  │  • Fleet Status  │                        │  │  ROS Master  │ │  │
│  │  • Strategy Ctrl │                        │  └──────┬───────┘ │  │
│  │  • Metrics       │                        │         │         │  │
│  │  • Collaboration │                        │  ┌──────▼───────┐ │  │
│  │  • Fault Inject  │                        │  │   Gazebo 9   │ │  │
│  │  • Scenarios     │                        │  │  (Physics)   │ │  │
│  └─────────────────┘                        │  └──────┬───────┘ │  │
│                                              │         │         │  │
│  ┌─────────────────┐    UDP/IP              │  ┌──────▼───────┐ │  │
│  │  BCI2000 + EEG  │───────────────────────►│  │ bci_control  │ │  │
│  │  (Emotiv Epoc)  │                        │  │  (Qt5 + C++) │ │  │
│  └─────────────────┘                        │  └──────┬───────┘ │  │
│                                              │         │ /BCI_info│  │
│                                              │  ┌──────▼───────┐ │  │
│                                              │  │nubot_control │ │  │
│                                              │  │  ×5 instances│ │  │
│                                              │  │  (C++ nodes) │ │  │
│                                              │  └──────────────┘ │  │
│                                              └────────────────────┘  │
└──────────────────────────────────────────────────────────────────────┘
```

### Data Flow

1. **Sensor Layer**: Each robot's Gazebo plugin publishes simulated sensor data (ball position, opponent locations, own odometry) to `/nubotN/nubot_gazebo/gazebo_info`.

2. **Perception & Strategy Layer** (`nubot_control`): Each robot processes sensor data, runs role assignment (active, passive, midfielder), and proposes a strategy. Before committing, it:
   - Publishes a `ConsensusVote` with its proposed strategy and confidence score.
   - Reads the MARL recommendation from `/marl/recommend_strategy`.
   - Reads the human BCI command from `/BCI_control/BCI_info`.
   - Applies the **Hybrid α model** to blend these inputs.

3. **Consensus Layer**: The `Consensus` module collects votes from all robots, performs weighted majority voting, and rejects outliers (Byzantine fault detection). Only after consensus is reached does the robot execute the agreed strategy.

4. **Actuation Layer**: The final strategy is converted into velocity commands (`/nubotN/nubotcontrol/velcmd`) that drive the robot's omnidirectional wheels in Gazebo.

5. **Monitoring Layer**: The React dashboard subscribes to all topics via `rosbridge_websocket` and visualizes the swarm state in real-time.

---

## Core Components

### 1. Robot Control Node (`nubot_control` — C++)

The brain of each robot. Runs as 5 independent ROS nodes (`nubot1`–`nubot5`), each executing the same control loop:

| File | Purpose |
|------|---------|
| `robot_control.cpp` | Main control loop: sensor fusion → strategy selection → motion planning |
| `robot_control.hpp` | Class definition with ROS subscribers/publishers |
| `consensus.cpp/.hpp` | Byzantine Fault Tolerant weighted majority voting |
| `role_assignment.cpp` | Dynamic role allocation (active, passive, midfielder) |
| `dribblestate.cpp` | Ball handling state machine |
| `behaviour.cpp` | Low-level behaviors (chase ball, shoot, pass, position) |

**Strategy Selection Priority Chain:**
```
Human BCI Command (if confidence > 0.6)
    → MARL Neural Network Suggestion
        → Classical Heuristic Fallback
```

### 2. BCI Control Node (`bci_control` — C++/Qt5)

Bridges the EEG headset to the ROS network:
- Receives raw EEG signals via UDP/IP socket from BCI2000.
- Parses P300/SSVEP patterns into strategy commands.
- Publishes `BCIInfo` messages with fields: `selectstrategy`, `attackmode`, `defendmode`, `intent_confidence`, `raw_signal_features`.

### 3. MARL Strategy Node (`bci_marl` — Python/PyTorch)

A centralized-training, decentralized-execution reinforcement learning node:
- Subscribes to the global game state.
- Runs a trained PyTorch neural network (3-layer MLP) to infer the optimal strategy.
- Publishes `StrategyInfo` with the recommended strategy to `/marl/recommend_strategy`.
- Each robot subscribes and uses this as a fallback when human confidence is low.

### 4. EEG Intent Classifier (`bci_control/scripts` — Python/PyTorch)

A CNN-based classifier that processes raw EEG signal features:
- Input: 8-channel EEG frequency bands.
- Output: Intent classification (attack, defend, hold) with a confidence probability.
- The `intent_confidence` field drives the **Hybrid α model**: when confidence drops below 0.6, the system automatically falls back to AI-driven strategies.

### 5. Fault Injection Framework (`fault_injector` — Python)

A ROS node for robustness testing:
- Listens on `/fault_injector/command` for JSON commands.
- Supports: node termination (`kill_node`), network latency injection (`set_latency`), and packet loss simulation (`set_packet_loss`).
- Enables systematic testing of the consensus layer's resilience.

### 6. Physics Simulator (`nubot_gazebo` — C++/Gazebo)

Custom Gazebo plugins for the RoboCup MSL environment:
- `nubot_gazebo.cpp`: Robot physics (omnidirectional drive, ball handling, shooting).
- `ball_gazebo.cpp`: Football physics (friction, bounce, spin).
- `rival_gazebo.cpp`: Opponent robot behaviors.
- World: Full-size MSL pitch (18m × 12m) with goals, field lines, and penalty areas.

### 7. React Web Dashboard (`bci-ui` — React/Vite)

A premium dark-themed dashboard replacing the legacy Qt interface:

| Component | Purpose |
|-----------|---------|
| `FieldDisplay.jsx` | Animated 2D tactical radar with glowing robot markers and pulsing halos |
| `RobotInfo.jsx` | Fleet status cards with role-colored accents, battery bars, and live telemetry |
| `ControlPanel.jsx` | Strategy selection (Attack/Defend modes), ROS connection, Start/Stop |
| `CollaborationPanel.jsx` | 4 Human-AI collaboration modes with dynamic α slider |
| `MetricsDashboard.jsx` | Real-time Recharts analytics (consensus score, latency, disagreement heatmap) |
| `FaultDashboard.jsx` | Interactive fault injection controls |
| `ScenarioEngine.jsx` | 5 predefined test scenarios (Penalty Defense, Fast Break, Network Chaos, etc.) |

---

## Research-Grade Features

### Byzantine Fault Tolerant Consensus

Each robot publishes a `ConsensusVote` message containing:
```
int32   robot_id          # Unique robot identifier
int32   strategy          # Proposed strategy code
float32 confidence_score  # Self-assessed confidence [0–1]
bool    is_faulty         # Fault flag
string  belief_state      # Serialized world model hash
```

The consensus module (`consensus.cpp`) implements **weighted majority voting**:
1. Collect votes from all N robots within a timeout window.
2. Weight each vote by the robot's `confidence_score`.
3. The strategy with the highest weighted vote count wins.
4. Robots with `belief_state` significantly divergent from the majority are flagged as potentially faulty.

### Hybrid α Blending Model

The system dynamically blends human and AI strategies:

```
Final Strategy = α × Human_Strategy + (1 − α) × Swarm_Strategy
```

Where α is determined by:
- **Human Override mode**: α = 1.0 (human has full control)
- **AI Autonomous mode**: α = 0.0 (swarm decides independently)
- **Hybrid Voting mode**: α is set by the operator via the dashboard slider
- **AI Assist mode**: α = 1.0 if human provides input, else α = 0.0

When `intent_confidence < 0.6`, the system automatically reduces α regardless of mode, preventing low-quality EEG signals from corrupting the swarm's behavior.

### Human-AI Collaboration Modes

| Mode | α Value | Behavior |
|------|---------|----------|
|  Human Override | 1.0 | Human has full control over strategy |
|  AI Assist | Dynamic | AI suggests strategies, human approves |
|  AI Autonomous | 0.0 | Swarm decides independently via MARL |
|  Hybrid Voting | Slider | Weighted blend of human + swarm consensus |

### Scenario Engine

Predefined test scenarios for structured demonstrations:

| Scenario | Type | Description |
|----------|------|-------------|
|  Penalty Defense | Strategy | Tight defensive formation against charging opponent |
|  Fast Break | Strategy | Counter-attack transition from defense to radical attack |
|  High Press | Strategy | Aggressive forward push with man-to-man marking |
|  Sensor Failure | Fault | Corrupted sensor data on Robot 2 & 3 |
|  Network Chaos | Fault | 40% packet loss + 300ms latency |

---

## Technology Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| **Robotics Middleware** | ROS (Robot Operating System) | Melodic |
| **Physics Simulation** | Gazebo | 9 |
| **Robot AI (C++)** | Consensus, Role Assignment, Behaviors | C++11 |
| **MARL (Python)** | PyTorch Neural Network | 2.0+ |
| **BCI Interface** | BCI2000 + Emotiv Epoc | — |
| **Web Dashboard** | React + Vite + Recharts | React 18 |
| **WebSocket Bridge** | rosbridge_server | — |
| **Containerization** | Docker + Docker Compose | — |
| **Virtual Display** | Xvfb (headless rendering) | — |

---

## Directory Structure

```
BCI_Multi_Robot/
├── Dockerfile                    # Docker image definition
├── docker-compose.yml            # Container orchestration
├── bci_multi_robot.launch        # Master ROS launch file
│
├── bci-ui/                       # React Web Dashboard
│   ├── src/
│   │   ├── App.jsx               # Main application with layout
│   │   ├── index.css             # Premium dark theme design system
│   │   └── components/
│   │       ├── FieldDisplay.jsx      # Animated tactical radar
│   │       ├── RobotInfo.jsx         # Fleet status telemetry
│   │       ├── ControlPanel.jsx      # Strategy commands
│   │       ├── CollaborationPanel.jsx# Human-AI mode selector
│   │       ├── MetricsDashboard.jsx  # Real-time analytics
│   │       ├── FaultDashboard.jsx    # Fault injection controls
│   │       └── ScenarioEngine.jsx    # Predefined test scenarios
│   └── package.json
│
└── src/                          # ROS Packages
    ├── nubot_common/             # Shared message definitions
    │   └── msgs/
    │       ├── BCIInfo.msg           # BCI command + confidence
    │       ├── ConsensusVote.msg     # Consensus voting protocol
    │       ├── StrategyInfo.msg      # MARL strategy recommendation
    │       ├── AllocationInfo.msg    # Role/battery/action data
    │       └── ... (17 message types)
    │
    ├── nubot_control/            # Robot AI (×5 instances)
    │   ├── include/
    │   │   ├── robot_control.hpp     # Main control class
    │   │   ├── consensus.hpp         # BFT consensus module
    │   │   └── role_assignment.hpp   # Dynamic role allocation
    │   └── src/
    │       ├── robot_control.cpp     # Strategy selection + Hybrid α
    │       ├── consensus.cpp         # Weighted majority voting
    │       └── behaviour.cpp         # Low-level robot behaviors
    │
    ├── bci_control/              # BCI ↔ ROS Bridge (Qt5/C++)
    │   └── scripts/
    │       └── eeg_intent_classifier.py  # CNN intent classifier
    │
    ├── bci_marl/                 # MARL Strategy Node (PyTorch)
    │   └── scripts/
    │       └── marl_strategy_node.py     # Neural network inference
    │
    ├── fault_injector/           # Robustness Testing Framework
    │   └── scripts/
    │       └── fault_manager.py          # Fault simulation node
    │
    ├── nubot_gazebo/             # Gazebo Simulation Plugins
    │   ├── src/
    │   │   ├── nubot_gazebo.cpp      # Robot physics plugin
    │   │   ├── ball_gazebo.cpp       # Football physics
    │   │   └── rival_gazebo.cpp      # Opponent behaviors
    │   └── launch/
    │       └── game_ready.launch     # Simulation launcher
    │
    └── nubot_description/        # Robot Models & World
        ├── models/                   # SDF models (robots, ball, field)
        └── worlds/
            └── robocup15MSL.world    # RoboCup MSL environment
```

---

## Setup & Installation

This section walks you through **every tool and dependency** required to build and run the project from scratch on a Windows machine.

---

### Step 1: Install Docker Desktop

Docker is used to containerize the entire ROS/Gazebo simulation environment so you don't need to install Ubuntu, ROS, or Gazebo on your machine directly.

1. Download Docker Desktop for Windows from [https://www.docker.com/products/docker-desktop/](https://www.docker.com/products/docker-desktop/)
2. Run the installer and follow the prompts.
3. During installation, ensure **"Use WSL 2 instead of Hyper-V"** is checked (recommended).
4. After installation, restart your computer if prompted.
5. Launch **Docker Desktop** and wait for the engine to start (the whale icon in the system tray should be steady, not animating).

**Verify installation:**
```powershell
docker --version
# Expected: Docker version 24.x or later

docker-compose --version
# Expected: Docker Compose version v2.x
```

> **Note:** Docker Desktop must be **running** before you can build or start the simulation.

---

### Step 2: Install Node.js

Node.js is required to run the React web dashboard that serves as the primary control interface.

1. Download the **LTS version** (v18 or later) from [https://nodejs.org/](https://nodejs.org/)
2. Run the installer with default settings. Ensure **"Add to PATH"** is checked.
3. Restart your terminal after installation.

**Verify installation:**
```powershell
node --version
# Expected: v18.x.x or later

npm --version
# Expected: 9.x.x or later
```

---

### Step 3: Install Git

Git is needed to clone the repository.

1. Download Git for Windows from [https://git-scm.com/download/win](https://git-scm.com/download/win)
2. Run the installer with default settings.

**Verify installation:**
```powershell
git --version
# Expected: git version 2.x.x
```

---

### Step 4: Clone the Repository

```powershell
git clone https://github.com/YOUR_USERNAME/BCI_Multi_Robot.git
cd BCI_Multi_Robot
```

---

### Step 5: Build and Start the Simulation (Docker)

This single command builds the entire simulation environment inside a Docker container. It installs ROS Melodic, Gazebo 9, compiles all C++ packages, and starts the simulation.

```powershell
docker-compose up --build
```

**What happens during the build:**

| Step | What it does | Time |
|------|-------------|------|
| 1 | Pulls `osrf/ros:melodic-desktop-full` base image | ~2 min (first time) |
| 2 | Installs Qt5, rosbridge, Mesa drivers, Xvfb | ~3 min |
| 3 | Copies your project source code into the container | ~5 sec |
| 4 | Fixes Windows line endings (CRLF → LF) on scripts | ~5 sec |
| 5 | Configures Gazebo model paths (disables online lookup) | ~2 sec |
| 6 | Compiles all C++ packages with `catkin_make` | ~30 sec |
| 7 | Launches ROS Master, Gazebo (headless), 5 Robot Nodes, rosbridge | Immediate |

**Expected output when running successfully:**
```
bci_multi_robot  | Rosbridge WebSocket server started at ws://0.0.0.0:9090
bci_multi_robot  | [ INFO] Finished loading Gazebo ROS API Plugin.
```

> **Note:** The simulation runs **headless** using Xvfb (virtual framebuffer). You do NOT need XLaunch/VcXsrv or any X11 server. All visualization happens through the React dashboard.

> **Subsequent starts** (without code changes) are faster — just run `docker-compose up` (no `--build`).

---

### Step 6: Install and Start the React Dashboard

Open a **new terminal window** (keep the Docker one running) and run:

```powershell
cd BCI_Multi_Robot\bci-ui

# Install all JavaScript dependencies (only needed once)
npm install

# Start the development server
npm run dev
```

**Expected output:**
```
  VITE v5.x.x  ready in 500ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: http://192.168.x.x:5173/
```

Open **http://localhost:5173** in your web browser (Chrome or Edge recommended).

---

### Step 7: (Optional) BCI Hardware Setup

If you want to use an actual EEG headset for brain-computer interface control:

#### Hardware Required

| Component | Model | Purpose |
|-----------|-------|---------|
| EEG Headset | Emotiv Epoc / Epoc X | 14-channel EEG signal acquisition |
| USB Dongle | Emotiv USB receiver | Wireless data transmission |
| Conductive Gel | Saline solution | Electrode-scalp contact improvement |

#### Software Required

1. **BCI2000** — Open-source BCI research platform
   - Download from [https://www.bci2000.org/](https://www.bci2000.org/)
   - Follow their installation guide for Windows
   - BCI2000 reads EEG signals and streams them via UDP/IP

2. **Emotiv PRO or EmotivBCI** — Headset configuration software
   - Download from [https://www.emotiv.com/emotiv-bci/](https://www.emotiv.com/emotiv-bci/)
   - Used to calibrate the headset and verify signal quality

#### BCI Configuration

1. Launch BCI2000 and configure the source module for your Emotiv headset.
2. Set the **UDP output** to stream to `127.0.0.1:5000` (the port the `bci_control` node listens on).
3. Train the P300 or SSVEP classifier using BCI2000's built-in training tools.
4. Once trained, the classifier will output strategy commands that the `bci_control` node translates into ROS messages.

> **Without an EEG headset**, the system works fully through the React dashboard — you select strategies manually via the UI, which is equivalent to what the BCI would do.

---

### Step 8: (Optional) MARL Model Training

The MARL strategy node ships with a **mock policy** that demonstrates the architecture. To train a real policy:

1. **Install PyTorch** inside the Docker container:
   ```bash
   docker exec -it bci_multi_robot bash
   pip install torch torchvision
   ```

2. **Collect training data** by running the simulation and recording state-action pairs.

3. **Train the model** using the provided network architecture in `bci_marl/scripts/marl_strategy_node.py`.

4. **Save the trained weights** and update the `model.load_state_dict()` call in the script.

---

## Troubleshooting

### Docker Build Fails

| Error | Solution |
|-------|----------|
| `Cannot connect to the Docker daemon` | Start Docker Desktop and wait for it to fully load |
| `network timeout` during `apt-get` | Check your internet connection; Docker needs to download packages |
| `catkin_make` compilation error | Run `docker-compose down` then `docker-compose up --build` to rebuild from scratch |

### Gazebo Crashes (Segmentation Fault)

The simulation runs headless by default. If you see a segfault in the logs:

```
[gazebo-2] process has died [pid XX, exit code 139]
```

This is usually harmless if `gzserver` is still running — it means only the GUI client crashed (which we don't need). Check if rosbridge is still active:
```
Rosbridge WebSocket server started at ws://0.0.0.0:9090
```

If rosbridge is running, the dashboard will work normally.

### Dashboard Can't Connect to ROS

| Symptom | Solution |
|---------|----------|
| Dashboard shows "DISCONNECTED" | Ensure the Docker container is running and rosbridge started on port 9090 |
| WebSocket connection refused | Check that port 9090 is mapped: `docker ps` should show `0.0.0.0:9090->9090/tcp` |
| Connection drops frequently | Check Docker Desktop resources — increase memory to at least 4GB |

### PowerShell Command Separator

PowerShell does not support `&&`. Use `;` instead:
```powershell
# Wrong (bash syntax):
cd bci-ui && npm run dev

# Correct (PowerShell):
cd bci-ui; npm run dev
```

### Model Not Found Error

```
[ERROR] model [football] does not exist
```

This is a non-critical warning. The football model loads via direct SDF path (not model database). The simulation continues normally.

---

## Usage Guide

### Basic Operation

1. The dashboard auto-connects to `ws://localhost:9090` (rosbridge).
2. Click **START** to begin the simulation.
3. Select a strategy: **Attack** (Balance/Radical/Conservative) or **Defend** (Zone/Marking/Focus).
4. Robots continuously execute the selected strategy. Click a new strategy to instantly switch.

### Collaboration Modes

Use the **Human-AI Collaboration** panel on the right sidebar to change how decisions are made:
- **Human Override**: Your strategy commands are absolute.
- **AI Assist**: The MARL network suggests strategies; you approve or override.
- **AI Autonomous**: The swarm decides independently.
- **Hybrid Voting**: Drag the α slider to blend your input with the swarm's consensus.

### Running Scenarios

Switch to the **Scenarios** tab and click a predefined scenario:
- **Penalty Defense** / **Fast Break** / **High Press** — test tactical formations.
- **Sensor Failure** / **Network Chaos** — test robustness under degraded conditions.

### Metrics Monitoring

The **Metrics** tab shows real-time analytics:
- **Strategy Switches**: How often the swarm changes formation.
- **BCI Interventions**: Number of human overrides.
- **Consensus Agreement Score**: How well the robots agree (0–100%).
- **Robot Disagreement Heatmap**: Per-robot disagreement levels.
- **EEG → Action Latency**: Time from brain signal to robot movement.

---

## Quick Reference

```
# Full startup (first time):
docker-compose up --build          # Terminal 1: Build + start simulation
cd bci-ui; npm install; npm run dev  # Terminal 2: Start dashboard

# Daily startup:
docker-compose up                  # Terminal 1: Start simulation
cd bci-ui; npm run dev             # Terminal 2: Start dashboard

# Stop everything:
docker-compose down                # Stop simulation
Ctrl+C                             # Stop dashboard

# Rebuild after code changes:
docker-compose up --build          # Rebuilds only changed layers
```

---

## Video Demo

<div align=center><img src="image/video.gif"></div>
