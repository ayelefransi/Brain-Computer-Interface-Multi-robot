#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
Game Manager Node — BCI Multi-Robot Football Simulation
========================================================
Manages game lifecycle AND publishes allocation_info (critical for
robot_control synchronization).

The robot_control nodes use message_filters::Synchronizer requiring
BOTH gazebo_info AND allocation_info. Without allocation_info,
robots NEVER get position updates and cannot move.
"""

import rospy
import threading
import time
from gazebo_msgs.srv import SetModelState
from gazebo_msgs.msg import ModelStates, ModelState
from geometry_msgs.msg import Pose, Twist, Point, Quaternion
from std_msgs.msg import Bool, Header
from nubot_common.msg import GameState, BCIInfo, AllocationInfo, Point2d

# ── Field geometry (cm, matching core.hpp) ──────────────────────
FIELD_LENGTH = 1800
FIELD_WIDTH  = 1200
GOAL_X       = FIELD_LENGTH / 2.0
GOAL_Y_HALF  = 100.0
CM2M_CONVERSION = 0.01
BALL_NAME    = 'football'
TEAM_NUM     = 5
OPP_TEAM_NUM = 4

# ── Strategy constants (from core.hpp enums) ────────────────────
STOPROBOT       = 0
STARTROBOT      = 1
STRATEGY_ATTACK = 1
STRATEGY_DEFEND = 2
CONSERVATIVE    = 4
BALANCE         = 5
RADICAL         = 6
PRESSING        = 19
COUNTER         = 20

# ── Default positions (Gazebo meters) ──────────────────────────
TEAM_A_SPAWN = [
    ('nubot1', -2.0,  0.0),
    ('nubot2', -4.0,  2.0),
    ('nubot3', -4.0, -2.0),
    ('nubot4', -6.0,  1.5),
    ('nubot5', -6.0, -1.5),
]
TEAM_B_SPAWN = [
    ('rival1',  2.0,  0.0),
    ('rival2',  4.0,  2.0),
    ('rival3',  4.0, -2.0),
    ('rival4',  6.0,  1.5),
]

EPISODE_TIME  = 300.0   # 5 minutes per episode
GOAL_COOLDOWN = 1.5     # Faster restart after goals


class GameManager:
    def __init__(self):
        rospy.init_node('game_manager', anonymous=False)

        self.state = GameState.STOPPED
        self.score_a = 0
        self.score_b = 0
        self.episode = 0
        self.start_time = None
        self.last_goal_time = 0
        self.ball_pos = (0.0, 0.0, 0.0)
        self.lock = threading.Lock()

        # Track user-selected strategy (BCI principle: human intent drives strategy)
        self.user_selectstrategy = STRATEGY_ATTACK
        self.user_attackmode = BALANCE
        self.user_defendmode = 0
        self.last_event = ''       # For scoreboard display
        self.event_clear_time = 0  # When to clear the event text

        # ── Publishers ──────────────────────────────────────────
        self.game_pub = rospy.Publisher('/game/state', GameState, queue_size=10, latch=True)
        self.bci_pub  = rospy.Publisher('BCI_control/BCI_info', BCIInfo, queue_size=1)
        # CRITICAL: allocation_info must be published for robot_control sync
        self.alloc_pub = rospy.Publisher('BCI_control/allocation_info', AllocationInfo, queue_size=10)

        # ── Subscribers ─────────────────────────────────────────
        self.model_sub = rospy.Subscriber('/gazebo/model_states', ModelStates, self._model_cb, queue_size=1)
        self.cmd_sub   = rospy.Subscriber('/game/command', Bool, self._command_cb, queue_size=1)
        # Listen for user strategy changes from dashboard
        self.bci_sub   = rospy.Subscriber('BCI_control/BCI_info', BCIInfo, self._user_bci_cb, queue_size=1)

        # ── Gazebo service ──────────────────────────────────────
        rospy.loginfo('[GameManager] Waiting for /gazebo/set_model_state...')
        try:
            rospy.wait_for_service('/gazebo/set_model_state', timeout=10)
            self.set_state_srv = rospy.ServiceProxy('/gazebo/set_model_state', SetModelState)
            rospy.loginfo('[GameManager] Gazebo set_model_state connected.')
        except rospy.ROSException:
            rospy.logwarn('[GameManager] set_model_state not available.')
            self.set_state_srv = None

        # ── Timers ──────────────────────────────────────────────
        self.timer = rospy.Timer(rospy.Duration(0.1), self._tick)
        # Publish allocation_info at 10Hz (same as bci_control_node)
        self.alloc_timer = rospy.Timer(rospy.Duration(0.1), self._publish_allocation)

        rospy.Timer(rospy.Duration(8.0), self._auto_start, oneshot=True)
        rospy.loginfo('[GameManager] Initialized. Publishing allocation_info at 10Hz. Auto-starting in 8s...')

    # ── Allocation Info Publisher ────────────────────────────────

    def _publish_allocation(self, event):
        """Publish AllocationInfo so robot_control sync filter fires.
        This replaces bci_control_node's role when its Qt loop is blocked."""
        msg = AllocationInfo()
        msg.header = Header()
        msg.header.stamp = rospy.Time.now()

        # Build list fields
        msg.robotID = list(range(1, TEAM_NUM + 1))
        msg.isvalid = [True] * TEAM_NUM
        msg.isdribble = [False] * TEAM_NUM
        msg.islocation = [False] * TEAM_NUM
        msg.batteryState = [100.0] * TEAM_NUM
        # char[] fields are bytes in Python 3 — use bytes, not list
        msg.currentRole = bytes(TEAM_NUM)
        msg.currentAction = bytes(TEAM_NUM)

        # Opponent velocities (4 opponents)
        msg.except_vel = []
        for j in range(OPP_TEAM_NUM):
            vel = Point2d()
            vel.x = 0.0
            vel.y = 0.0
            msg.except_vel.append(vel)

        self.alloc_pub.publish(msg)

    # ── Callbacks ───────────────────────────────────────────────

    def _model_cb(self, msg):
        try:
            idx = msg.name.index(BALL_NAME)
            p = msg.pose[idx].position
            with self.lock:
                self.ball_pos = (p.x * 100.0, p.y * 100.0, p.z * 100.0)
        except ValueError:
            pass

    def _command_cb(self, msg):
        if msg.data:
            self._start_game()
        else:
            self._stop_game()

    def _user_bci_cb(self, msg):
        """Capture user strategy selection from dashboard (BCI principle)."""
        if not msg.isreset and msg.stop_start:
            if msg.selectstrategy > 0:
                self.user_selectstrategy = msg.selectstrategy
            if msg.attackmode > 0:
                self.user_attackmode = msg.attackmode
            if msg.defendmode > 0:
                self.user_defendmode = msg.defendmode
            rospy.loginfo('[GameManager] User strategy: select=%d atk=%d def=%d',
                          self.user_selectstrategy, self.user_attackmode, self.user_defendmode)

    def _auto_start(self, event):
        if self.state == GameState.STOPPED:
            self._start_game()

    # ── Game lifecycle ──────────────────────────────────────────

    def _start_game(self):
        with self.lock:
            self.state = GameState.PLAYING
            self.start_time = rospy.Time.now()
            self.episode += 1
        rospy.loginfo('[GameManager] MATCH STARTED - Episode %d', self.episode)
        self._send_bci_reset()
        rospy.Timer(rospy.Duration(1.5), lambda e: self._send_bci_start(), oneshot=True)

    def _stop_game(self):
        with self.lock:
            self.state = GameState.STOPPED
        self._send_bci_stop()
        rospy.loginfo('[GameManager] MATCH PAUSED')

    def _reset_after_goal(self, scoring_team):
        with self.lock:
            self.state = GameState.RESET
        self._send_bci_stop()
        self._reset_positions()
        rospy.sleep(GOAL_COOLDOWN)
        with self.lock:
            self.state = GameState.PLAYING
        self._send_bci_reset()
        rospy.Timer(rospy.Duration(1.5), lambda e: self._send_bci_start(), oneshot=True)

    def _end_episode(self):
        with self.lock:
            self.state = GameState.FINISHED
        self._send_bci_stop()
        rospy.loginfo('[GameManager] EPISODE %d FINISHED - ManUtd %d - %d Arsenal',
                      self.episode, self.score_a, self.score_b)
        # Auto-start next episode after 3 seconds
        rospy.Timer(rospy.Duration(3.0), self._auto_start, oneshot=True)

    # ── Main tick ───────────────────────────────────────────────

    def _tick(self, event):
        with self.lock:
            state = self.state
            bx, by, bz = self.ball_pos

        if state != GameState.PLAYING:
            self._publish_state()
            return

        elapsed = (rospy.Time.now() - self.start_time).to_sec() if self.start_time else 0
        if elapsed >= EPISODE_TIME:
            self._end_episode()
            self._publish_state()
            return

        now = time.time()
        if now - self.last_goal_time < GOAL_COOLDOWN + 2:
            self._publish_state()
            return

        # ── Goal detection ──────────────────────────────────
        if bx > GOAL_X and abs(by) < GOAL_Y_HALF:
            self.score_a += 1
            self.last_goal_time = now
            self.last_event = '⚽ GOAL! Manchester United scores! (%d-%d)' % (self.score_a, self.score_b)
            self.event_clear_time = now + 8
            rospy.loginfo('[GameManager] %s', self.last_event)
            threading.Thread(target=self._reset_after_goal, args=('A',), daemon=True).start()
            self._publish_state()
            return
        elif bx < -GOAL_X and abs(by) < GOAL_Y_HALF:
            self.score_b += 1
            self.last_goal_time = now
            self.last_event = '⚽ GOAL! Arsenal scores! (%d-%d)' % (self.score_a, self.score_b)
            self.event_clear_time = now + 8
            rospy.loginfo('[GameManager] %s', self.last_event)
            threading.Thread(target=self._reset_after_goal, args=('B',), daemon=True).start()
            self._publish_state()
            return

        # ── Out of bounds — touchline (side lines) ─────────
        HALF_W = FIELD_WIDTH / 2.0
        HALF_L = FIELD_LENGTH / 2.0
        if abs(by) > HALF_W + 30:
            # Ball went out on the side — throw-in
            side = 'left' if by < 0 else 'right'
            self.last_event = '📏 THROW-IN (%s side)' % side
            self.event_clear_time = now + 5
            rospy.loginfo('[GameManager] %s', self.last_event)
            # Place ball at touchline where it went out
            reset_y = (HALF_W - 50) * (1 if by > 0 else -1)
            self._reset_ball(bx, reset_y)
            rospy.sleep(0.5)

        # ── Ball past goal line but NOT a goal ─────────────
        elif bx > HALF_L + 30 and abs(by) >= GOAL_Y_HALF:
            # Ball past ManUtd's attacking end but missed the goal
            # If nubot last touched → corner for ManUtd, else goal kick for Arsenal
            # Simplified: alternate based on ball y position
            if abs(by) > 200:
                self.last_event = '🚩 CORNER KICK — Manchester United'
                self.event_clear_time = now + 5
                corner_y = (HALF_W - 20) * (1 if by > 0 else -1)
                self._reset_ball(HALF_L - 20, corner_y)
            else:
                self.last_event = '🥅 GOAL KICK — Arsenal'
                self.event_clear_time = now + 5
                self._reset_ball(HALF_L - 200, 0)
            rospy.loginfo('[GameManager] %s', self.last_event)
            rospy.sleep(0.5)

        elif bx < -(HALF_L + 30) and abs(by) >= GOAL_Y_HALF:
            # Ball past Arsenal's attacking end but missed the goal
            if abs(by) > 200:
                self.last_event = '🚩 CORNER KICK — Arsenal'
                self.event_clear_time = now + 5
                corner_y = (HALF_W - 20) * (1 if by > 0 else -1)
                self._reset_ball(-(HALF_L - 20), corner_y)
            else:
                self.last_event = '🥅 GOAL KICK — Manchester United'
                self.event_clear_time = now + 5
                self._reset_ball(-(HALF_L - 200), 0)
            rospy.loginfo('[GameManager] %s', self.last_event)
            rospy.sleep(0.5)

        # Clear event text after timeout
        if self.event_clear_time > 0 and now > self.event_clear_time:
            self.last_event = ''
            self.event_clear_time = 0

        self._publish_state()

    # ── Publishing ──────────────────────────────────────────────

    def _publish_state(self):
        msg = GameState()
        msg.state = self.state
        msg.score_team_a = self.score_a
        msg.score_team_b = self.score_b
        msg.elapsed_time = (rospy.Time.now() - self.start_time).to_sec() if self.start_time else 0.0
        msg.episode_time_limit = EPISODE_TIME
        msg.episode_number = self.episode
        msg.last_event = self.last_event
        self.game_pub.publish(msg)

    def _reset_ball(self, x_cm, y_cm):
        """Reset ball to specific position (for throw-ins, corners, goal kicks)."""
        if not self.set_state:
            return
        try:
            state = ModelState()
            state.model_name = 'football'
            state.pose = Pose(
                position=Point(x_cm * CM2M_CONVERSION, y_cm * CM2M_CONVERSION, 0.0),
                orientation=Quaternion(0, 0, 0, 1)
            )
            state.twist = Twist()  # Stop the ball
            state.reference_frame = 'world'
            self.set_state(state)
        except Exception as e:
            rospy.logwarn('[GameManager] Ball reset failed: %s', e)

    def _send_bci_reset(self):
        msg = BCIInfo()
        msg.isreset = True
        msg.ball_state = 0
        msg.stop_start = True
        msg.selectstrategy = 0
        msg.attackmode = 0
        msg.defendmode = 0
        msg.selectrobot = 0
        msg.robotmode = 0
        msg.intent_confidence = 0.0
        msg.raw_signal_features = ''
        self.bci_pub.publish(msg)
        rospy.loginfo('[GameManager] Sent BCI RESET')

    def _send_bci_start(self):
        msg = BCIInfo()
        msg.isreset = False
        msg.ball_state = 0
        msg.stop_start = True
        msg.selectstrategy = STRATEGY_ATTACK
        msg.attackmode = BALANCE
        msg.defendmode = 0
        msg.selectrobot = 0
        msg.robotmode = 0
        msg.intent_confidence = 0.8
        msg.raw_signal_features = ''
        self.bci_pub.publish(msg)
        rospy.loginfo('[GameManager] Sent BCI START (ATTACK/BALANCE)')
        self._start_republish()

    def _send_bci_stop(self):
        msg = BCIInfo()
        msg.isreset = False
        msg.ball_state = 0
        msg.stop_start = False
        msg.selectstrategy = 0
        msg.attackmode = 0
        msg.defendmode = 0
        msg.selectrobot = 0
        msg.robotmode = 0
        msg.intent_confidence = 0.0
        msg.raw_signal_features = ''
        self.bci_pub.publish(msg)
        self._stop_republish()

    def _start_republish(self):
        self._stop_republish()
        self._republish_timer = rospy.Timer(rospy.Duration(2.0), self._republish_cb)

    def _stop_republish(self):
        if hasattr(self, '_republish_timer') and self._republish_timer:
            self._republish_timer.shutdown()
            self._republish_timer = None

    def _republish_cb(self, event):
        """Heartbeat republish using the USER's last selected strategy (BCI intent)."""
        if self.state == GameState.PLAYING:
            msg = BCIInfo()
            msg.isreset = False
            msg.ball_state = 0
            msg.stop_start = True
            msg.selectstrategy = self.user_selectstrategy
            msg.attackmode = self.user_attackmode
            msg.defendmode = self.user_defendmode
            msg.selectrobot = 0
            msg.robotmode = 0
            msg.intent_confidence = 0.8
            msg.raw_signal_features = ''
            self.bci_pub.publish(msg)

    # ── Reset positions ─────────────────────────────────────────

    def _reset_positions(self):
        if self.set_state_srv is None:
            return
        self._set_model_pose(BALL_NAME, 0.0, 0.0, 0.12)
        for name, x, y in TEAM_A_SPAWN:
            self._set_model_pose(name, x, y, 0.0)
        for name, x, y in TEAM_B_SPAWN:
            self._set_model_pose(name, x, y, 0.0)

    def _set_model_pose(self, name, x, y, z):
        try:
            state = ModelState()
            state.model_name = name
            state.pose = Pose(position=Point(x, y, z), orientation=Quaternion(0, 0, 0, 1))
            state.twist = Twist()
            state.reference_frame = 'world'
            self.set_state_srv(state)
        except rospy.ServiceException as e:
            rospy.logwarn('[GameManager] Failed to reset %s: %s', name, e)


if __name__ == '__main__':
    try:
        gm = GameManager()
        rospy.spin()
    except rospy.ROSInterruptException:
        pass
