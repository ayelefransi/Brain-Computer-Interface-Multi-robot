#!/bin/bash
set -e
rm -f /etc/apt/sources.list.d/ros-latest.list
apt-get update
apt-get install -y curl gnupg2
curl -s https://raw.githubusercontent.com/ros/rosdistro/master/ros.asc | apt-key add -
echo "deb http://packages.ros.org/ros/ubuntu focal main" > /etc/apt/sources.list.d/ros-latest.list
apt-get update
DEBIAN_FRONTEND=noninteractive apt-get install -y tzdata
DEBIAN_FRONTEND=noninteractive apt-get install -y ros-noetic-desktop-full python3-rosdep python3-rosinstall python3-rosinstall-generator python3-wstool build-essential python3-catkin-tools qt5-default qtbase5-dev qtchooser qt5-qmake qtbase5-dev-tools libqt5websockets5-dev qtdeclarative5-dev
rosdep init || true
rosdep update
echo "source /opt/ros/noetic/setup.bash" >> ~/.bashrc
