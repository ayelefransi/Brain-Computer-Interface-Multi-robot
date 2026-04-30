cmake_minimum_required(VERSION 3.0.2)
project(fault_injector)

find_package(catkin REQUIRED COMPONENTS
  rospy
  std_msgs
  nubot_common
)

catkin_package()

catkin_install_python(PROGRAMS
  scripts/fault_manager.py
  DESTINATION ${CATKIN_PACKAGE_BIN_DESTINATION}
)
