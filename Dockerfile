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

# Fix Windows line endings and permissions + install rendering deps
RUN apt-get update && apt-get install -y dos2unix libgl1-mesa-dri libgl1-mesa-glx mesa-utils libosmesa6 xvfb && \
    find /catkin_ws/src/BCI_Multi_Robot -type f -name "*.sh" -exec dos2unix {} + && \
    find /catkin_ws/src/BCI_Multi_Robot -type f -name "*.sh" -exec chmod +x {} + && \
    find /catkin_ws/src/BCI_Multi_Robot -type f -name "*.launch" -exec dos2unix {} +

# Disable Gazebo online model database — use only local models
RUN mkdir -p ~/.ignition/fuel && \
    echo '---' > ~/.ignition/fuel/config.yaml && \
    echo 'servers:' >> ~/.ignition/fuel/config.yaml && \
    echo '  - name: osrf' >> ~/.ignition/fuel/config.yaml && \
    echo '    url: https://fuel.ignitionrobotics.org' >> ~/.ignition/fuel/config.yaml && \
    mkdir -p /root/.gazebo/ && \
    echo '<?xml version="1.0" ?><gazebo><model_database><uri>file:///catkin_ws/src/BCI_Multi_Robot/src/nubot_description/models</uri></model_database></gazebo>' > /root/.gazebo/gui.ini.tmp

# Build the workspace
RUN /bin/bash -c "source /opt/ros/melodic/setup.bash && \
    catkin_make --pkg nubot_common && \
    catkin_make"

# Add source command to bashrc
RUN echo "source /opt/ros/melodic/setup.bash" >> ~/.bashrc
RUN echo "source /catkin_ws/devel/setup.bash" >> ~/.bashrc

ENV GAZEBO_MODEL_PATH=/catkin_ws/src/BCI_Multi_Robot/src/nubot_description/models:/usr/share/gazebo-9/models
ENV GAZEBO_MODEL_DATABASE_URI=''

# Xvfb provides a virtual display for headless gzserver rendering
CMD ["/bin/bash", "-c", "Xvfb :99 -screen 0 1024x768x24 & export DISPLAY=:99 && export LIBGL_ALWAYS_SOFTWARE=1 && sleep 1 && source /catkin_ws/devel/setup.bash && cd /catkin_ws/src/BCI_Multi_Robot && roslaunch bci_multi_robot.launch"]
