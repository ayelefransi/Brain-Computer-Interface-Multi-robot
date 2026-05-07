# 🧠 BCI Multi-Robot Football — Brain-Computer Interface Swarm Control

> **A real-time multi-robot football simulation where human brain signals guide team strategy through a Brain-Computer Interface, while AI agents handle low-level execution.**

[![ROS](https://img.shields.io/badge/ROS-Noetic-blue)](http://wiki.ros.org/noetic)
[![Gazebo](https://img.shields.io/badge/Gazebo-11-orange)](http://gazebosim.org/)
[![React](https://img.shields.io/badge/React-18-61dafb)](https://reactjs.org/)
[![Python](https://img.shields.io/badge/Python-3.8+-yellow)](https://python.org)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE.md)

---

## 🎯 Overview

This project implements a **Brain-Computer Interface (BCI)** system for multi-robot swarm control in a competitive football (RoboCup MSL) simulation. A human operator selects high-level team strategies through the BCI interface, while the robots autonomously execute tactics using a combination of:

- **Multi-Agent Reinforcement Learning (MARL)** — AI-recommended strategies based on real-time game observation
- **Consensus Protocol** — Weighted voting to align the swarm on a single strategy
- **Human Override** — BCI input takes priority when confidence exceeds 0.6

### Key Features

| Feature | Description |
|---------|-----------|
| 🏟️ **Full Football Simulation** | 5v5 match with goal detection, scoring, and episode management |
| 🧠 **BCI-in-the-Loop** | Human selects attack/defend strategies via React dashboard |
| 🤖 **Opponent AI** | Enhanced rule-based rival team with dynamic role swapping and pressing |
| 📊 **MARL Strategy Advisor** | Neural network policy trained on real game observations |
| 🗳️ **Consensus Voting** | Robots agree on strategy through weighted DBI-based voting |
| 🎮 **Live Dashboard** | Real-time scoreboard, pass lanes, possession bar, and strategy controls |
| ⚡ **Fault Injection** | Test swarm resilience by disabling individual robots |
| ⚽ **Ball Passing** | Intelligent teammate evaluation and pressure-based passing |
| 🧤 **Goalkeeper** | Dedicated GK role with ball tracking, dive behavior, and clearance kicks |
| 🏃 **Advanced Strategies** | Pressing (high press) and Counterattack formations |

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    GAME MANAGER                              │
│  Goal Detection │ Score Tracking │ Episode Lifecycle │ Reset │
└──────────────────────┬──────────────────────────────────────┘
                       │ /game/state
                       ▼
┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐
│  MARL Policy │  │  BCI Input   │  │   Consensus Layer    │
│  (PyTorch)   │  │  (React UI)  │  │ (Weighted DBI Vote)  │
│              │  │              │  │                      │
│ 26-dim state │  │ Strategy     │  │ Fault-tolerant       │
│ → 3 actions  │  │ selection    │  │ agreement protocol   │
└──────┬───────┘  └──────┬───────┘  └──────────┬───────────┘
       │                 │                     │
       └────────┬────────┘                     │
                │ (BCI overrides if conf > 0.6)│
                ▼                              │
        ┌───────────────┐                      │
        │ Final Strategy│◄─────────────────────┘
        │ ATTACK:       │
        │  Conservative │
        │  Balance      │
        │  Radical      │
        │ DEFEND:       │
        │  Regional     │
        │  Man-to-Man   │
        │  Focus        │
        └───────┬───────┘
                │
                ▼
        ┌───────────────┐    ┌───────────────┐
        │ Role Assign   │    │ Opponent AI   │
        │  Active       │    │  Ball Chaser  │
        │  Passive      │    │  Goalkeeper   │
        │  Assistant    │    │  Defender     │
        │  Midfield     │    │  Midfielder   │
        │  Substitute   │    │  Support Atk  │
        └───────┬───────┘    └───────┬───────┘
                │                    │
                ▼                    ▼
        ┌─────────────────────────────────────┐
        │         GAZEBO SIMULATION            │
        │  RoboCup MSL Field │ 10 Robots │ Ball│
        └─────────────────────────────────────┘
```

---

## 📁 Project Structure

```
BCI-Multi-Robot/
├── bci_multi_robot.launch          # Main launch file
├── bci-ui/                         # React dashboard
│   └── src/
│       ├── App.jsx                 # Main application
│       └── components/
│           ├── Scoreboard.jsx      # Live score + timer
│           ├── GameControls.jsx    # Start/Pause/Reset
│           ├── FieldDisplay.jsx    # 2D field visualization
│           ├── ControlPanel.jsx    # Strategy selection buttons
│           ├── RobotInfo.jsx       # Robot status cards
│           ├── MetricsDashboard.jsx # Performance analytics
│           └── ...
├── src/
│   ├── game_manager/               # NEW: Game lifecycle manager
│   │   └── scripts/
│   │       └── game_manager_node.py
│   ├── opponent_ai/                # NEW: Rule-based rival controller
│   │   └── scripts/
│   │       └── opponent_controller.py
│   ├── bci_marl/                   # MARL strategy advisor (PyTorch)
│   │   └── scripts/
│   │       └── marl_strategy_node.py
│   ├── bci_control/                # BCI ↔ ROS bridge (C++/Qt)
│   ├── nubot_control/              # Robot behavior engine (C++)
│   │   └── src/
│   │       ├── robot_control.cpp   # Main control loop
│   │       ├── behaviour.cpp       # PD motion controller
│   │       ├── consensus.cpp       # Consensus voting protocol
│   │       └── role_assignment.cpp # Position calculation
│   ├── nubot_common/               # Shared messages & utilities
│   │   ├── msgs/                   # 18 ROS message definitions
│   │   └── core/                   # Constants, math utilities
│   ├── nubot_gazebo/               # Gazebo plugins & world
│   │   └── launch/
│   │       └── game_ready.launch   # Gazebo world configuration
│   └── nubot_description/          # Robot URDF models
│       ├── models/                 # Gazebo model meshes
│       └── worlds/                 # RoboCup MSL field world
└── Dockerfile                      # Docker build (headless mode)
```

---

## 🎮 Game Rules

| Rule | Value |
|------|-------|
| **Match duration** | 3 minutes per episode |
| **Teams** | 5 Nubots (your team) vs 5 Rivals (AI) |
| **Field size** | 18m × 12m (RoboCup MSL standard) |
| **Goal scored** | Ball crosses goal line (x > ±9m, \|y\| < 1m) |
| **After goal** | 3-second pause → auto-reset to kickoff positions |
| **Strategy control** | Human selects via BCI dashboard at any time |

---

## 🚀 Quick Start

### Prerequisites

- **Windows 11** with WSL2 + WSLg enabled
- **Ubuntu 20.04** WSL2 distribution
- **ROS Noetic** (`ros-noetic-desktop-full`)
- **Node.js 18+** (for React dashboard)

### 1. Build the ROS workspace

```bash
# In your Ubuntu 20.04 WSL terminal:
cd ~/catkin_ws
source /opt/ros/noetic/setup.bash
catkin_make
```

### 2. Launch the simulation

```bash
source ~/catkin_ws/devel/setup.bash
export GAZEBO_MODEL_DATABASE_URI=''
export GAZEBO_MODEL_PATH=~/catkin_ws/src/BCI_Multi_Robot/src/nubot_description/models:/usr/share/gazebo-11/models
roslaunch ~/catkin_ws/src/BCI_Multi_Robot/bci_multi_robot.launch
```

The **Gazebo 3D window** will appear on your Windows desktop via WSLg.

### 3. Start the dashboard

```bash
# In a separate terminal (Windows or WSL):
cd bci-ui
npm install
npm run dev
```

Open **http://localhost:5173** — you'll see the live scoreboard, robot positions, and strategy controls.

### 4. Play the game

1. Click **Start** in the Game Controls panel
2. Watch robots autonomously position and chase the ball
3. Select **Attack** or **Defend** strategies to override the AI
4. Monitor the score, timer, and robot status in real-time

---

## 🧠 Decision Pipeline

The system implements a **3-tier decision hierarchy**:

```
Priority 1: Human BCI Override (confidence > 0.6)
    ↓ (fallback if low confidence)
Priority 2: MARL AI Recommendation
    ↓ (fallback if MARL unavailable)
Priority 3: Game-Theoretic Strategy (DBI + Consensus)
```

### Strategies

**Attack Mode** (when your team has ball possession):
| Strategy | Behavior |
|----------|----------|
| `CONSERVATIVE` | Cautious advancement, maintain defensive shape |
| `BALANCE` | Mixed approach, standard formation |
| `RADICAL` | Aggressive push, all players advance |
| `PRESSING` | High press — all field robots push into opponent half |
| `COUNTER` | Counterattack — fast-break formation with wide flanking |

**Defend Mode** (when opponents have possession):
| Strategy | Behavior |
|----------|----------|
| `REGIONAL` | Zone defense, cover areas of field |
| `MAN2MAN` | Each robot marks a specific opponent |
| `FOCUS` | Concentrate defense near the ball |

---

## 🤖 Robot Roles

### Controlled Team (Nubots)
| Role | Robot | Behavior |
|------|-------|----------|
| **Active** | Nearest to ball | Chases ball, dribbles, shoots, and passes under pressure |
| **Passive** | Positioned | Creates passing options, strategic positioning |
| **Assistant** | Positioned | Flanks for support, blocks opponents |
| **Midfield** | Center control | Controls center field, maintains formation |
| **Goalkeeper** | nubot5 | Guards own goal, tracks ball Y-position, clears ball when caught |

### Opponent Team (Rivals)
| Role | Robot | Behavior |
|------|-------|----------|
| **Ball Chaser** | Nearest rival | Aggressively pursues ball, shoots when close to goal |
| **Goalkeeper** | rival5 | Tracks ball's y-position with dive behavior |
| **Defender** | rival4 | Holds position between ball and own goal |
| **Midfielder** | rival3 | Controls center field, cuts passing lanes |
| **Support Attacker** | rival2 | Flanks ball for passing opportunities |

---

## 📊 MARL System

### Observation Space (26 dimensions)
- Ball position & velocity (4)
- 5 teammate positions (10)
- 5 opponent positions (10)
- Score differential (1)
- Ball possession flag (1)

### Reward Shaping
| Event | Reward |
|-------|--------|
| Goal scored | +10.0 |
| Goal conceded | -10.0 |
| Ball possession | +0.1/step |
| Ball advancement | +0.05/step |

### Network Architecture
- 3-layer MLP with residual connections
- Layer normalization for training stability
- Separate attack and defend policy networks
- Orthogonal weight initialization

---

## 🔧 ROS Topics

| Topic | Type | Description |
|-------|------|-------------|
| `/game/state` | `GameState` | Score, timer, game state |
| `/game/command` | `Bool` | Start/stop match |
| `/BCI_control/BCI_info` | `BCIInfo` | Human strategy commands |
| `/marl/recommend_strategy` | `StrategyInfo` | AI strategy recommendation |
| `/nubotX/nubotcontrol/velcmd` | `VelCmd` | Robot velocity commands |
| `/rivalX/nubotcontrol/velcmd` | `VelCmd` | Opponent velocity commands |
| `/nubotcontrol/consensus_votes` | `ConsensusVote` | Consensus voting |
| `/gazebo/model_states` | `ModelStates` | All robot/ball positions |

---

## 🏗️ Technology Stack

| Layer | Technology |
|-------|-----------|
| **Simulation** | Gazebo 11 (Classic) |
| **Middleware** | ROS Noetic |
| **Robot Control** | C++ (PD controller, role assignment) |
| **Game Logic** | Python (game manager, opponent AI) |
| **AI/ML** | PyTorch (MARL policy networks) |
| **Frontend** | React 18 + Vite |
| **Communication** | rosbridge WebSocket (port 9090) |
| **Rendering** | WSLg (GPU-accelerated Linux GUI on Windows) |

---

## 📚 Research Background

This project explores the intersection of:

1. **Brain-Computer Interfaces** — Human-in-the-loop control of autonomous systems
2. **Multi-Agent Reinforcement Learning** — Decentralized policy learning for cooperative agents
3. **Consensus Protocols** — Fault-tolerant agreement in distributed robotic systems
4. **Game Theory** — Strategy selection using Davies-Bouldin Index (DBI) analysis

### Key Contributions
- BCI-mediated swarm strategy override with confidence-weighted fallback
- Integration of MARL recommendations with human decision-making
- Consensus-based strategy agreement across heterogeneous robot team
- Real-time 5v5 football simulation with complete game lifecycle

---

## 📄 License

This project is licensed under the MIT License — see [LICENSE.md](LICENSE.md) for details.
