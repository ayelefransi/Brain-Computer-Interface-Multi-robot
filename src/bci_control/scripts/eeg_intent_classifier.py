#!/usr/bin/env python
import rospy
import torch
import torch.nn as nn
import numpy as np
import threading
from nubot_common.msg import BCIInfo

class MockEEGClassifier(nn.Module):
    def __init__(self):
        super(MockEEGClassifier, self).__init__()
        self.conv = nn.Sequential(
            nn.Conv1d(1, 16, kernel_size=3, padding=1),
            nn.ReLU(),
            nn.Flatten(),
            nn.Linear(16 * 64, 128),
            nn.ReLU(),
            nn.Linear(128, 5) # 5 possible intents
        )
        
    def forward(self, x):
        return self.conv(x)

class EEGIntentNode:
    def __init__(self):
        rospy.init_node('eeg_intent_classifier', anonymous=True)
        
        self.model = MockEEGClassifier()
        self.bci_pub = rospy.Publisher('/BCI_control/BCI_info', BCIInfo, queue_size=10)
        
        # In a real system, we would subscribe to raw EEG UDP stream
        # For mock, we'll run a timer that simulates random intents with confidence
        self.timer = rospy.Timer(rospy.Duration(2.0), self.timer_callback)
        rospy.loginfo("EEG Intent Classifier initialized.")

    def timer_callback(self, event):
        # Generate random raw EEG signal
        raw_eeg = torch.randn(1, 1, 64)
        
        with torch.no_grad():
            logits = self.model(raw_eeg)
            probs = torch.softmax(logits, dim=1)
            confidence, action = torch.max(probs, dim=1)
            
        confidence = confidence.item()
        action = action.item()
        
        msg = BCIInfo()
        # Mocking values
        # action 0: Attack, 1: Defend, 2: Regional, 3: Focus, 4: Balance
        if action == 0:
            msg.selectstrategy = 2 # STRATEGY_ATTACK = 2 (approx, we'll assume constants)
            msg.attackmode = 2 # BALANCE
        elif action == 1:
            msg.selectstrategy = 3 # STRATEGY_DEFEND
            msg.defendmode = 4 # REGIONAL
        else:
            msg.selectstrategy = 0 # NO_STRATEGY
            
        msg.intent_confidence = confidence
        msg.raw_signal_features = "mock_signal_features"
        
        self.bci_pub.publish(msg)

if __name__ == '__main__':
    try:
        node = EEGIntentNode()
        rospy.spin()
    except rospy.ROSInterruptException:
        pass
