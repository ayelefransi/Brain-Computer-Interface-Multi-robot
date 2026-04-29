# Human-Multi-Robot Strategic Consensus with Brain-Computer Interface

## What the Project Does

This project provides an advanced human-swarm interaction framework where a human can actively participate in the strategy selection of a multi-robot system. 

In distributed multi-robot systems (like autonomous soccer robots), the "world model" maintained by each individual robot can become **inconsistent** due to measurement errors from onboard sensors or network delays. These differential world models often cause the swarm to choose conflicting or incorrect strategies. 

To resolve this, this project introduces a **Brain-Computer Interface (BCI)** that allows a human operator to:
1. Monitor the swarm's real-time consensus.
2. Intervene and dictate **multi-robot strategy selection** when the swarm is confused.
3. Take direct control of a **single robot at any time**.

The simulation environment is built around the RoboCup Middle Size League (MSL) format, featuring autonomous omnidirectional robots playing soccer.

---

## System Architecture

The simulation system is composed of several decoupled layers integrated via the **Robot Operating System (ROS)** framework:

1. **The Brain-Computer Interface (BCI2000):** A non-invasive Emotiv Epoc headset runs on a host Windows machine. It reads EEG signals (P300 or SSVEP) from the human operator and opens a **UDP/IP socket** to stream these commands.
2. **Dockerized Ubuntu/ROS Environment:** Because the simulation relies on legacy dependencies (ROS Melodic and Gazebo 9), the core logic runs inside an isolated Docker container, ensuring perfect cross-platform compatibility.
3. **Control Terminal (React Web Dashboard):** A modernized, responsive web-based UI built with React and Vite. It connects to the ROS backend via `rosbridge_websocket` to visualize the state of the robots (battery, role, current action, live field radar) and allows the operator to dynamically issue strategies.
4. **Physics Simulator (nubot_gazebo):** An open-source 3D robotics simulator that renders the soccer field, physics interactions, and the robots.
5. **Robot Logic Nodes (nubot_control):** The core AI programs that control the robots, calculate pathfinding, and generate distributed strategies. Each robot in the environment is a separate ROS node that communicates with others via ROS topics.

---

## Commands and Setup

We have modernized the runtime environment to use **Docker** and **Docker Compose**. This completely eliminates the need to dual-boot an outdated Ubuntu 18.04 system.

### Prerequisites
- Docker Desktop installed and running.
- An X11 Server running on your host machine (e.g., VcXsrv for Windows, XQuartz for Mac) to render the GUIs. 
Close your currently running XLaunch / VcXsrv from the system tray (bottom right of your screen).
Open XLaunch again.
Select Multiple windows -> click Next.
Select Start no client -> click Next.
On the Extra Settings screen:
UNCHECK "Native opengl" (this is the key to fixing the swrast error).
CHECK "Disable access control".
Click Next and Finish.
Once restarted with those settings, run docker-compose up --build again in your terminal.

### Running the Simulation
To build the ROS workspace and launch the simulation, simply open your terminal in the project root directory and run:

```bash
cd BCI_Multi_Robot
docker-compose up --build

```

This command will:
1. Build an `osrf/ros:melodic-desktop-full` container.
2. Compile the `nubot_common` and multi-robot packages using `catkin_make`.
3. Launch the ROS Master, the Gazebo 3D Simulator, and the `rosbridge_websocket` server.

### Running the React Web UI
Once the Docker container is running, open a new terminal on your host machine to start the React web dashboard:

```bash
cd bci-ui
npm install
npm run dev
```

Open the provided `localhost` URL in your web browser to access the control terminal.

---

## Expected Output

When you run the launch commands, you will interact with two main interfaces:

1. **The Gazebo 3D Simulator (X11 Window):**
   - A fully rendered 3D physics environment.
   - Displays a green soccer pitch with 5 NuBots and the football spawned in their initial formations.

2. **The React Web Dashboard (Browser):**
   - A sleek, dark-themed dashboard.
   - Shows a live 2D radar view of the soccer field updating in real-time.
   - The right panel displays the telemetry of each NuBot (Battery Level, Role, Current Action).

### How to Play (Continuous Strategy Control)
1. In the React UI, click **Connect ROS** to establish the WebSocket connection to the backend.
2. Click the **START** button.
3. To command the robots, click any of the intuitive **Strategy buttons** (e.g., `Attack: Balance`, `Defend: Zone`).
4. **Continuous Execution:** The robots will continuously execute the selected strategy without timing out. To change their behavior, simply click a new strategy button to instantly update the swarm's tactical formation.
---

## Video Example

<div align=center><img src="image/video.gif"></div>
