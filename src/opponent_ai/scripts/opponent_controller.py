#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
Arsenal AI — Smart Opponent Controller
========================================
Moves rival robots via Gazebo SetModelState AND manipulates the ball
to simulate dribbling, passing, and shooting.

Ball manipulation: when a rival is close to the ball, it applies velocity
to the ball via SetModelState to simulate kicks/dribbles.
"""

import rospy
import math
import random
import threading
from gazebo_msgs.msg import ModelStates, ModelState
from gazebo_msgs.srv import SetModelState
from geometry_msgs.msg import Pose, Twist, Point, Quaternion
from nubot_common.msg import GameState

# ── Field constants (cm) ────────────────────────────────────────
FIELD_LENGTH = 1800
FIELD_WIDTH  = 1200
# Arsenal attacks LEFT goal (nubot goal)
ATTACK_GOAL_X  = -(FIELD_LENGTH / 2.0)  # -900
# Arsenal defends RIGHT goal
DEFEND_GOAL_X  =  (FIELD_LENGTH / 2.0)  #  900
CM2M = 0.01
BALL_NAME = 'football'

# ── Tuning ──────────────────────────────────────────────────────
MAX_VEL      = 300.0
CHASE_GAIN   = 4.0
POS_GAIN     = 2.8
DT           = 0.05   # 20Hz
DRIBBLE_DIST = 60.0   # cm - close enough to "have" the ball
SHOOT_RANGE  = 500.0  # cm - distance to goal to shoot
PASS_RANGE   = 250.0  # cm - distance to teammate for passing
KICK_SPEED_M = 4.0    # m/s ball velocity on kick
DRIBBLE_SPEED_M = 1.5 # m/s ball velocity when dribbling


class RivalRobot:
    def __init__(self, robot_id):
        self.id = robot_id
        self.name = 'rival{}'.format(robot_id)
        self.pos = (0.0, 0.0)  # cm
        self.heading = 0.0

    def move(self, vx, vy):
        speed = math.hypot(vx, vy)
        if speed > MAX_VEL:
            r = MAX_VEL / speed
            vx *= r
            vy *= r
        new_x = self.pos[0] + vx * DT
        new_y = self.pos[1] + vy * DT
        half_l = FIELD_LENGTH / 2.0 + 50
        half_w = FIELD_WIDTH / 2.0 + 50
        new_x = max(-half_l, min(half_l, new_x))
        new_y = max(-half_w, min(half_w, new_y))
        if speed > 10:
            self.heading = math.atan2(vy, vx)
        return (new_x * CM2M, new_y * CM2M)

    def dist_to(self, x, y):
        return math.hypot(self.pos[0] - x, self.pos[1] - y)


class ArsenalAI:
    def __init__(self):
        rospy.init_node('opponent_ai', anonymous=False)

        self.rivals = {i: RivalRobot(i) for i in range(1, 5)}
        self.ball_pos = (0.0, 0.0)
        self.ball_vel = (0.0, 0.0)
        self.nubot_positions = {}
        self.game_playing = False
        self.lock = threading.Lock()
        self.kick_cooldown = rospy.Time.now()

        rospy.loginfo('[Arsenal AI] Waiting for /gazebo/set_model_state...')
        try:
            rospy.wait_for_service('/gazebo/set_model_state', timeout=10)
            self.set_state = rospy.ServiceProxy('/gazebo/set_model_state', SetModelState)
            rospy.loginfo('[Arsenal AI] Gazebo service connected')
        except rospy.ROSException:
            rospy.logwarn('[Arsenal AI] set_model_state unavailable!')
            self.set_state = None

        rospy.Subscriber('/gazebo/model_states', ModelStates, self._model_cb, queue_size=1)
        rospy.Subscriber('/game/state', GameState, self._game_cb, queue_size=1)

        self.timer = rospy.Timer(rospy.Duration(DT), self._tick)
        rospy.loginfo('[Arsenal AI] Active — dribble/pass/shoot enabled')

    def _model_cb(self, msg):
        with self.lock:
            for i, name in enumerate(msg.name):
                px = msg.pose[i].position.x * 100.0
                py = msg.pose[i].position.y * 100.0
                if name == BALL_NAME:
                    self.ball_pos = (px, py)
                    self.ball_vel = (
                        msg.twist[i].linear.x * 100.0,
                        msg.twist[i].linear.y * 100.0
                    )
                elif name.startswith('nubot'):
                    self.nubot_positions[name] = (px, py)
                elif name.startswith('rival'):
                    try:
                        rid = int(name.replace('rival', ''))
                        if rid in self.rivals:
                            self.rivals[rid].pos = (px, py)
                    except ValueError:
                        pass

    def _game_cb(self, msg):
        self.game_playing = (msg.state == 1)

    def _set_model(self, name, x_m, y_m, heading=0.0, vx_m=0.0, vy_m=0.0):
        if not self.set_state:
            return
        try:
            state = ModelState()
            state.model_name = name
            state.pose = Pose(
                position=Point(x_m, y_m, 0.0),
                orientation=Quaternion(0, 0, math.sin(heading/2), math.cos(heading/2))
            )
            state.twist = Twist()
            state.twist.linear.x = vx_m
            state.twist.linear.y = vy_m
            state.reference_frame = 'world'
            self.set_state(state)
        except rospy.ServiceException:
            pass

    def _kick_ball(self, direction_x, direction_y, speed_m):
        """Apply velocity to ball in given direction."""
        if (rospy.Time.now() - self.kick_cooldown).to_sec() < 0.3:
            return  # Cooldown
        dist = math.hypot(direction_x, direction_y)
        if dist < 0.01:
            return
        vx = speed_m * direction_x / dist
        vy = speed_m * direction_y / dist
        bx_m = self.ball_pos[0] * CM2M
        by_m = self.ball_pos[1] * CM2M
        self._set_model(BALL_NAME, bx_m, by_m, 0.0, vx, vy)
        self.kick_cooldown = rospy.Time.now()

    def _tick(self, event):
        if not self.game_playing:
            return

        with self.lock:
            bx, by = self.ball_pos
            bvx, bvy = self.ball_vel

        # Predict ball position
        pred_bx = bx + bvx * 0.25
        pred_by = by + bvy * 0.25

        # Assign roles — nearest = chaser
        dists = [(r.dist_to(bx, by), rid) for rid, r in self.rivals.items()]
        dists.sort()
        chaser_id = dists[0][1]
        support_id = dists[1][1]

        ball_in_attack = bx < 0
        ball_near_own_goal = bx > 300

        for rid, robot in self.rivals.items():
            if rid == chaser_id:
                vx, vy = self._chase(robot, bx, by, pred_bx, pred_by, support_id)
            elif rid == support_id and ball_near_own_goal:
                vx, vy = self._chase(robot, bx, by, pred_bx, pred_by, chaser_id)
            elif rid == support_id:
                vx, vy = self._support(robot, bx, by, ball_in_attack)
            elif ball_near_own_goal:
                vx, vy = self._defend(robot, bx, by)
            else:
                vx, vy = self._midfield(robot, bx, by, ball_in_attack)

            new_x_m, new_y_m = robot.move(vx, vy)
            self._set_model(robot.name, new_x_m, new_y_m, robot.heading)

    def _chase(self, robot, bx, by, pred_bx, pred_by, partner_id):
        dist = robot.dist_to(bx, by)

        if dist < DRIBBLE_DIST:
            # Robot "has" the ball — decide: shoot, pass, or dribble
            goal_dist = math.hypot(ATTACK_GOAL_X - robot.pos[0], 0 - robot.pos[1])

            if goal_dist < SHOOT_RANGE:
                # SHOOT at goal with random offset
                goal_y = random.uniform(-80, 80)
                dx = ATTACK_GOAL_X - robot.pos[0]
                dy = goal_y - robot.pos[1]
                self._kick_ball(dx, dy, KICK_SPEED_M)
                rospy.loginfo('[Arsenal] Rival%d SHOOTS! (dist=%.0f)', robot.id, goal_dist)
                return (dx * 2, dy * 2)

            # Check if under pressure from nubots
            nearest_nubot = 9999
            for name, npos in self.nubot_positions.items():
                d = math.hypot(robot.pos[0] - npos[0], robot.pos[1] - npos[1])
                if d < nearest_nubot:
                    nearest_nubot = d

            if nearest_nubot < 200 and partner_id in self.rivals:
                # PASS to partner
                partner = self.rivals[partner_id]
                dx = partner.pos[0] - robot.pos[0]
                dy = partner.pos[1] - robot.pos[1]
                pass_dist = math.hypot(dx, dy)
                if 100 < pass_dist < 700:
                    speed = min(KICK_SPEED_M, pass_dist * CM2M * 0.8)
                    self._kick_ball(dx, dy, max(speed, 2.0))
                    rospy.loginfo('[Arsenal] Rival%d PASSES to Rival%d', robot.id, partner_id)
                    return (0, 0)

            # DRIBBLE toward goal
            dx = ATTACK_GOAL_X - robot.pos[0]
            dy = -robot.pos[1] * 0.3  # Drift toward center
            self._kick_ball(dx, dy, DRIBBLE_SPEED_M)
            return (CHASE_GAIN * dx * 0.3, CHASE_GAIN * dy * 0.3)
        else:
            # Chase ball
            dx = pred_bx - robot.pos[0]
            dy = pred_by - robot.pos[1]
            return (CHASE_GAIN * dx, CHASE_GAIN * dy)

    def _support(self, robot, bx, by, ball_in_attack):
        offset_y = 250.0 if by < 0 else -250.0
        if ball_in_attack:
            tx = bx - 200.0
            ty = by + offset_y * 0.6
        else:
            tx = bx + 150.0
            ty = by + offset_y * 0.4
        tx = max(-800.0, min(800.0, tx))
        ty = max(-500.0, min(500.0, ty))
        return (POS_GAIN * (tx - robot.pos[0]), POS_GAIN * (ty - robot.pos[1]))

    def _defend(self, robot, bx, by):
        tx = max(DEFEND_GOAL_X - 350.0, (bx + DEFEND_GOAL_X) / 2.0)
        ty = max(-100.0, min(100.0, by * 0.5))
        return (POS_GAIN * 1.3 * (tx - robot.pos[0]), POS_GAIN * 1.3 * (ty - robot.pos[1]))

    def _midfield(self, robot, bx, by, ball_in_attack):
        if ball_in_attack:
            tx = bx * 0.4
            ty = -by * 0.4
        else:
            tx = bx * 0.3 + 200.0
            ty = -by * 0.3
        tx = max(-200.0, min(700.0, tx))
        ty = max(-450.0, min(450.0, ty))
        return (POS_GAIN * (tx - robot.pos[0]), POS_GAIN * (ty - robot.pos[1]))


if __name__ == '__main__':
    try:
        ai = ArsenalAI()
        rospy.spin()
    except rospy.ROSInterruptException:
        pass
