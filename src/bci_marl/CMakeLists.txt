cmake_minimum_required(VERSION 3.0.2)
project(bci_marl)

find_package(catkin REQUIRED COMPONENTS
  rospy
  std_msgs
  nubot_common
)

catkin_package()

catkin_install_python(PROGRAMS
  scripts/marl_strategy_node.py
  DESTINATION ${CATKIN_PACKAGE_BIN_DESTINATION}
)
