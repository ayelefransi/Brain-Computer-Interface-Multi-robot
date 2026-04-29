FROM osrf/ros:melodic-desktop-full

# Install QT and other dependencies
RUN apt-get update && apt-get install -y \
    qt5-default \
    qtbase5-dev \
    qtchooser \
    qt5-qmake \
    qtbase5-dev-tools \
    libqt5websockets5-dev \
    qtdeclarative5-dev \
    build-essential \
    python-catkin-tools \
    ros-melodic-rosbridge-server \
    && rm -rf /var/lib/apt/lists/*

# Set up the workspace
WORKDIR /catkin_ws
COPY . /catkin_ws/src/BCI_Multi_Robot

# Fix Windows line endings and permissions for bash scripts and launch files
RUN apt-get update && apt-get install -y dos2unix libgl1-mesa-dri libgl1-mesa-glx mesa-utils && \
    find /catkin_ws/src/BCI_Multi_Robot -type f -name "*.sh" -exec dos2unix {} + && \
    find /catkin_ws/src/BCI_Multi_Robot -type f -name "*.sh" -exec chmod +x {} + && \
    find /catkin_ws/src/BCI_Multi_Robot -type f -name "*.launch" -exec dos2unix {} +

# Fix Ignition Fuel URL to prevent model download hangs
RUN mkdir -p ~/.ignition/fuel && \
    echo '---' > ~/.ignition/fuel/config.yaml && \
    echo 'servers:' >> ~/.ignition/fuel/config.yaml && \
    echo '  - name: osrf' >> ~/.ignition/fuel/config.yaml && \
    echo '    url: https://fuel.ignitionrobotics.org' >> ~/.ignition/fuel/config.yaml

# Build the workspace
RUN /bin/bash -c "source /opt/ros/melodic/setup.bash && \
    catkin_make --pkg nubot_common && \
    catkin_make"

# Add source command to bashrc
RUN echo "source /opt/ros/melodic/setup.bash" >> ~/.bashrc
RUN echo "source /catkin_ws/devel/setup.bash" >> ~/.bashrc

ENV GAZEBO_MODEL_PATH=/catkin_ws/src/BCI_Multi_Robot/src/nubot_description/models:${GAZEBO_MODEL_PATH}

CMD ["/bin/bash", "-c", "source /catkin_ws/devel/setup.bash && cd /catkin_ws/src/BCI_Multi_Robot && roslaunch bci_multi_robot.launch"]
