#!/usr/bin/env python
import rospy
from std_msgs.msg import String
import os
import json

class FaultManager:
    def __init__(self):
        rospy.init_node('fault_manager', anonymous=True)
        self.cmd_sub = rospy.Subscriber('/fault_injector/command', String, self.command_callback)
        rospy.loginfo("Fault Manager initialized.")

    def command_callback(self, msg):
        try:
            cmd = json.loads(msg.data)
            action = cmd.get("action")
            target = cmd.get("target")
            
            if action == "kill_node":
                rospy.logwarn("Killing node: %s", target)
                os.system("rosnode kill {}".format(target))
            elif action == "set_latency":
                latency = cmd.get("value")
                rospy.logwarn("Setting latency %s on %s", latency, target)
                rospy.set_param("/fault_injector/latency/{}".format(target), latency)
            elif action == "set_packet_loss":
                loss = cmd.get("value")
                rospy.logwarn("Setting packet loss %s on %s", loss, target)
                rospy.set_param("/fault_injector/packet_loss/{}".format(target), loss)
        except Exception as e:
            rospy.logerr("Failed to parse fault command: %s", str(e))

if __name__ == '__main__':
    try:
        node = FaultManager()
        rospy.spin()
    except rospy.ROSInterruptException:
        pass
