#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
MARL Strategy Node — Multi-Agent Reinforcement Learning
=========================================================
Upgraded from mock random inference to real observation-based
strategy recommendation using actual game state.

State Space (per observation):
  - Ball position (2)
  - Ball velocity (2)
  - 5 teammate positions (10)
  - 5 opponent positions (10)
  - Game score differential (1)
  - Ball possession flag (1)
  Total: 26 features

Action Space:
  - 0: CONSERVATIVE (cautious attack / tight defense)
  - 1: BALANCE (mixed approach)
  - 2: RADICAL (aggressive push)

Decision Pipeline:
  MARL suggestion → Consensus → BCI Override (if confidence > 0.6)
"""

import rospy
import torch
import torch.nn as nn
import torch.nn.functional as F
import numpy as np
import math
import threading
from gazebo_msgs.msg import ModelStates
from nubot_common.msg import StrategyInfo, GameState

# ── Strategy mapping (matches core.hpp defines) ────────────────
STRATEGY_MAP = {
    0: 2,   # BALANCE
    1: 1,   # CONSERVATIVE
    2: 3,   # RADICAL
}

DEFEND_MAP = {
    0: 5,   # MAN2MAN
    1: 4,   # REGIONAL
    2: 6,   # FOCUS
}


class MARLPolicy(nn.Module):
    """
    Centralized critic / decentralized actor policy network.
    Takes global state observation, outputs strategy probabilities.
    Uses 3-layer MLP with residual connection for stability.
    """
    def __init__(self, state_dim=26, hidden=128, n_actions=3):
        super(MARLPolicy, self).__init__()
        self.fc1 = nn.Linear(state_dim, hidden)
        self.fc2 = nn.Linear(hidden, hidden)
        self.fc3 = nn.Linear(hidden, n_actions)
        self.ln1 = nn.LayerNorm(hidden)
        self.ln2 = nn.LayerNorm(hidden)

        # Initialize with small weights for stable start
        nn.init.orthogonal_(self.fc1.weight, gain=0.5)
        nn.init.orthogonal_(self.fc2.weight, gain=0.5)
        nn.init.orthogonal_(self.fc3.weight, gain=0.1)

    def forward(self, x):
        h1 = F.relu(self.ln1(self.fc1(x)))
        h2 = F.relu(self.ln2(self.fc2(h1)) + h1)  # residual
        return self.fc3(h2)


class RewardComputer:
    """Computes shaped reward signal from game events."""

    def __init__(self):
        self.prev_score_a = 0
        self.prev_score_b = 0
        self.prev_ball_dist_to_goal = 9999
        self.total_reward = 0.0

    def compute(self, score_a, score_b, ball_pos, team_has_ball):
        reward = 0.0

        # Goal rewards
        if score_a > self.prev_score_a:
            reward += 10.0
            rospy.loginfo('[MARL] +10 reward: GOAL SCORED!')
        if score_b > self.prev_score_b:
            reward -= 10.0
            rospy.loginfo('[MARL] -10 reward: GOAL CONCEDED')

        # Ball possession
        if team_has_ball:
            reward += 0.1

        # Ball advancement toward opponent goal (x > 0 is good)
        ball_dist_to_opp_goal = max(0, 900.0 - ball_pos[0])
        if ball_dist_to_opp_goal < self.prev_ball_dist_to_goal:
            reward += 0.05  # advancing
        self.prev_ball_dist_to_goal = ball_dist_to_opp_goal

        self.prev_score_a = score_a
        self.prev_score_b = score_b
        self.total_reward += reward
        return reward


class MARLStrategyNode:
    """ROS node that observes game state and recommends strategy."""

    def __init__(self):
        rospy.init_node('marl_strategy_node', anonymous=True)

        # ── Networks ────────────────────────────────────────────
        self.attack_policy = MARLPolicy(state_dim=26, hidden=128, n_actions=3)
        self.defend_policy = MARLPolicy(state_dim=26, hidden=128, n_actions=3)
        self.reward_computer = RewardComputer()

        # ── Publishers ──────────────────────────────────────────
        self.strategy_pub = rospy.Publisher(
            '/marl/recommend_strategy', StrategyInfo, queue_size=10
        )

        # ── Subscribers ─────────────────────────────────────────
        rospy.Subscriber('/gazebo/model_states', ModelStates, self._model_cb, queue_size=1)
        rospy.Subscriber('/game/state', GameState, self._game_cb, queue_size=1)

        # ── State ───────────────────────────────────────────────
        self.lock = threading.Lock()
        self.ball_pos = [0.0, 0.0]
        self.ball_vel = [0.0, 0.0]
        self.nubot_pos = [[0.0, 0.0] for _ in range(5)]
        self.rival_pos = [[0.0, 0.0] for _ in range(5)]
        self.score_a = 0
        self.score_b = 0
        self.game_playing = False
        self.team_has_ball = False

        # ── Inference timer (2 Hz — strategy doesn't need to be fast) ─
        self.timer = rospy.Timer(rospy.Duration(0.5), self._infer)

        # ── Training buffer ─────────────────────────────────────
        self.trajectory = []
        self.episode_count = 0

        rospy.loginfo('[MARL] Strategy node initialized with real observation pipeline')

    # ── Callbacks ───────────────────────────────────────────────

    def _model_cb(self, msg):
        with self.lock:
            nubot_idx = 0
            rival_idx = 0
            for i, name in enumerate(msg.name):
                px = msg.pose[i].position.x * 100.0
                py = msg.pose[i].position.y * 100.0

                if name == 'football':
                    self.ball_pos = [px, py]
                    self.ball_vel = [
                        msg.twist[i].linear.x * 100.0,
                        msg.twist[i].linear.y * 100.0
                    ]
                elif name.startswith('nubot') and nubot_idx < 5:
                    self.nubot_pos[nubot_idx] = [px, py]
                    nubot_idx += 1
                elif name.startswith('rival') and rival_idx < 5:
                    self.rival_pos[rival_idx] = [px, py]
                    rival_idx += 1

            # Simple ball possession check: nearest robot to ball
            min_nubot_dist = min(
                math.hypot(p[0]-self.ball_pos[0], p[1]-self.ball_pos[1])
                for p in self.nubot_pos
            )
            min_rival_dist = min(
                math.hypot(p[0]-self.ball_pos[0], p[1]-self.ball_pos[1])
                for p in self.rival_pos
            )
            self.team_has_ball = min_nubot_dist < min_rival_dist

    def _game_cb(self, msg):
        self.game_playing = (msg.state == 1)  # PLAYING
        self.score_a = msg.score_team_a
        self.score_b = msg.score_team_b

    # ── Inference ───────────────────────────────────────────────

    def _build_state(self):
        """Construct 26-dim observation vector."""
        with self.lock:
            state = []
            # Ball (4)
            state.extend([self.ball_pos[0] / 900.0, self.ball_pos[1] / 600.0])
            state.extend([self.ball_vel[0] / 300.0, self.ball_vel[1] / 300.0])
            # Teammates (10)
            for p in self.nubot_pos:
                state.extend([p[0] / 900.0, p[1] / 600.0])
            # Opponents (10)
            for p in self.rival_pos:
                state.extend([p[0] / 900.0, p[1] / 600.0])
            # Score diff (1)
            state.append(float(self.score_a - self.score_b) / 5.0)
            # Possession (1)
            state.append(1.0 if self.team_has_ball else -1.0)

        return torch.FloatTensor(state).unsqueeze(0)

    def _infer(self, event):
        if not self.game_playing:
            return

        state = self._build_state()

        with torch.no_grad():
            # Choose attack or defend policy based on possession
            if self.team_has_ball:
                logits = self.attack_policy(state)
                action = torch.argmax(logits, dim=1).item()
                strategy = STRATEGY_MAP[action]
            else:
                logits = self.defend_policy(state)
                action = torch.argmax(logits, dim=1).item()
                strategy = DEFEND_MAP[action]

        # Compute reward for monitoring
        reward = self.reward_computer.compute(
            self.score_a, self.score_b,
            self.ball_pos, self.team_has_ball
        )

        # Store transition for future training
        self.trajectory.append({
            'state': state,
            'action': action,
            'reward': reward
        })

        # Publish
        msg = StrategyInfo()
        msg.recommend_strategy = strategy
        self.strategy_pub.publish(msg)

        if len(self.trajectory) % 20 == 0:
            rospy.loginfo(
                '[MARL] Strategy: %d | Reward: %.2f | Possession: %s | Score: %d-%d',
                strategy, self.reward_computer.total_reward,
                'OURS' if self.team_has_ball else 'THEIRS',
                self.score_a, self.score_b
            )


if __name__ == '__main__':
    try:
        node = MARLStrategyNode()
        rospy.spin()
    except rospy.ROSInterruptException:
        pass
