#!/usr/bin/env python
import rospy
import torch
import torch.nn as nn
import numpy as np
import threading
from nubot_common.msg import StrategyInfo, OminiVisionInfo, BCIInfo

class MockMARLPolicy(nn.Module):
    def __init__(self):
        super(MockMARLPolicy, self).__init__()
        self.fc = nn.Sequential(
            nn.Linear(20, 64),
            nn.ReLU(),
            nn.Linear(64, 3) # 3 strategies: BALANCE, CONSERVATIVE, RADICAL (or REGIONAL, MAN2MAN, FOCUS)
        )
        
    def forward(self, x):
        return self.fc(x)

class MARLStrategyNode:
    def __init__(self):
        rospy.init_node('marl_strategy_node', anonymous=True)
        
        self.policy = MockMARLPolicy()
        self.strategy_pub = rospy.Publisher('/marl/recommend_strategy', StrategyInfo, queue_size=10)
        
        # Subscribe to some global state or local state. For now, we mock global state via vision info.
        self.vision_sub = rospy.Subscriber('/omnivision/OmniVisionInfo', OminiVisionInfo, self.vision_callback)
        
        self.latest_state = None
        self.lock = threading.Lock()
        
        self.timer = rospy.Timer(rospy.Duration(0.5), self.timer_callback)
        rospy.loginfo("MARL Strategy Node initialized.")

    def vision_callback(self, msg):
        # In a real scenario, we extract positions, velocities, etc.
        # For mock, we just generate random features to keep it non-blocking and fast
        with self.lock:
            self.latest_state = torch.rand(1, 20)

    def timer_callback(self, event):
        with self.lock:
            if self.latest_state is None:
                return
            state = self.latest_state
            
        # Inference
        with torch.no_grad():
            action_logits = self.policy(state)
            action = torch.argmax(action_logits, dim=1).item()
            
        # Map to strategy
        # Let's say action 0 = BALANCE, 1 = CONSERVATIVE, 2 = RADICAL
        # Note: StrategyInfo msg uses char/uint8, check nubot_common/core/define.hpp
        # Actually define.hpp maps them: CONSERVATIVE 1, BALANCE 2, RADICAL 3
        # Or REGIONAL 4, MAN2MAN 5, FOCUS 6
        strategy_map = [2, 1, 3] 
        chosen_strategy = strategy_map[action]
        
        msg = StrategyInfo()
        msg.recommend_strategy = chosen_strategy
        self.strategy_pub.publish(msg)

if __name__ == '__main__':
    try:
        node = MARLStrategyNode()
        rospy.spin()
    except rospy.ROSInterruptException:
        pass
