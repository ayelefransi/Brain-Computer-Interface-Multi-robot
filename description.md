# 🧠 BCI Multi-Robot System — Technical Description

This document provides a detailed technical overview of the Brain-Computer Interface (BCI) Multi-Robot Football system, covering its architecture, algorithms, and implementation details.

---

## 🏗️ System Architecture

The project follows a modular, layered architecture that integrates human-in-the-loop control with autonomous multi-agent systems.

### 1. Frontend Layer (BCI Dashboard)
- **Technology**: React 18, Vite, Lucide Icons, Tailwind-like CSS.
- **Role**: Provides a real-time visualization of the field and a control interface for the human operator.
- **Communication**: Uses `rosbridge_suite` (WebSockets on port 9090) to send JSON commands to ROS and receive game state updates.

### 2. MARL Strategy Layer (`bci_marl`)
- **Technology**: PyTorch, Python 3.
- **Architecture**: A 3-layer Multi-Layer Perceptron (MLP) with **residual connections** and **layer normalization**.
- **Function**: Processes a 26-dimensional game state to recommend the optimal tactical strategy (Attack/Defend) based on learned experience.

### 3. Control & Logic Layer (`nubot_control`)
- **Technology**: C++ (ROS Melodic/Noetic).
- **Function**: The "brain" of each individual robot. It handles:
  - **Consensus Protocol**: Voting among robots to agree on a team-wide strategy.
  - **Role Assignment**: Dynamic calculation of which robot should be the Ball Chaser (Active), Supporter, or Defender.
  - **Motion Control**: PD-based omnidirectional movement logic.

### 4. Simulation Layer (`nubot_gazebo`)
- **Technology**: Gazebo 11.
- **Function**: Simulates the physics of the RoboCup MSL (Middle Size League) field, including ball friction, robot collisions, and motor dynamics.

---

## 🎯 Project Tasks & Robot Roles

### Project Tasks
The primary task is a **Fully Autonomous 5v5 Soccer Match** against a rule-based AI team. The system manages the entire "Match Lifecycle":
1.  **Kick-off**: Positioning robots at starting points.
2.  **Active Play**: Chasing the ball, passing, and shooting.
3.  **Goal Detection**: Monitoring if the ball crosses the goal line.
4.  **Reset**: Automatically resetting the world and scores after a goal or time-out.

### Robot Tasks: Navigation vs. Arm
The robots used are **Navigation (Mobile) Robots**. Specifically, they are omnidirectional wheeled platforms designed for high-speed soccer.
- **Mechanisms**: They do **not** have arms. Instead, they feature:
  - **Dribbling System**: An active solenoid/motor mechanism to hold the ball while moving.
  - **Kicking/Shooting System**: A flat-plate solenoid to propel the ball toward the goal.
- **Tactical Roles**:
  - **ACTIVE**: The primary ball chaser. Nearest robot to the ball.
  - **PASSIVE/ASSISTANT**: Positioning for passes or blocking opponents.
  - **MIDFIELD**: Controlling the center of the pitch.
  - **SUBSTITUTE**: Waiting on the sidelines, ready to swap in if a robot is "killed" by the fault injector.

---

## 📊 Uncertainty & Strategy Algorithms

To handle the uncertainty of a dynamic soccer environment, the system employs several mathematical frameworks:

### 1. Davies-Bouldin Index (DBI)
The system uses **DBI Analysis** to evaluate strategy effectiveness. 
- **How it works**: It treats robot and opponent positions as clusters. It calculates the ratio of within-cluster scatter to between-cluster separation.
- **Application**: The robots calculate DBI for different formations (Regional, Man-to-Man, Focus). A lower DBI indicates a more "compact" and logically sound formation for a given defensive strategy.

### 2. Weighted Consensus Protocol
To ensure the swarm doesn't fragment (different robots following different strategies), they use a **Weighted Voting Algorithm**:
- Each robot casts a `ConsensusVote` containing its locally calculated best strategy and a **confidence score**.
- The team aggregates these votes; strategies with higher cumulative confidence are selected.
- This provides **fault tolerance**: if one robot's sensors are "uncertain" or faulty, the rest of the team overrides its decision.

### 3. Convex Hull Area Calculation
For defensive strategy drafting, the robots calculate the **Convex Hull** of the opponent team's positions. 
- **Algorithm**: The "Gift Wrapping" (Jarvis March) algorithm is used to find the perimeter of the opponent's presence.
- **Strategy**: If the area covered by the opponent's convex hull is concentrated in a specific zone, the system triggers a `ZONE` or `FOCUS` defense.

### 4. MARL Observation Space
The MARL agent monitors uncertainty by processing 26 features:
- Ball Pos/Vel (4)
- Teammate Positions (10)
- Opponent Positions (10)
- Score & Possession (2)
This high-dimensional input allows the neural network to identify patterns that simple rule-based logic might miss.

---

## 🧠 Brain-Computer Interface (BCI) Implementation

The BCI implementation bridges human cognitive intent with robotic swarm execution.

### Signal Pipeline
1.  **Command Generation**: In the current simulation, BCI intent is captured via the **React Dashboard**. In a research environment, this maps to **EEG (Electroencephalogram)** features like P300 potentials or Motor Imagery.
2.  **Intent Encoding**: Commands are encoded as `BCIInfo` messages containing:
    - `attackmode` / `defendmode` (The tactical intent).
    - `intent_confidence` (A value from 0 to 1 representing the BCI decoder's certainty).
3.  **Conflict Resolution**:
    - **High Confidence (> 0.6)**: The human intent directly overrides the MARL and Consensus layers. The swarm immediately switches to the human's chosen strategy.
    - **Low Confidence (< 0.6)**: The system treats the BCI input as a "suggestion" and prioritizes the MARL AI recommendation to ensure safety and performance.

### Fault Monitoring
The **Fault Injector** node allows researchers to simulate uncertainties like:
- **Node Kill**: Simulating a robot hardware failure.
- **Latency/Packet Loss**: Simulating unreliable BCI or Inter-robot communication.
The Consensus and BCI layers are then evaluated on how well they maintain team performance under these "uncertain" conditions.
