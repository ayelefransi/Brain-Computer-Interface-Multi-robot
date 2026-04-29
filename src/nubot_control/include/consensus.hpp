#ifndef _NUBOT_CONSENSUS_H
#define _NUBOT_CONSENSUS_H

#include <vector>
#include <map>
#include <ros/ros.h>
#include <nubot_common/ConsensusVote.h>

namespace nubot {

class Consensus {
public:
    Consensus(int my_id);
    ~Consensus();

    // Store a vote received from another robot
    void updateVote(const nubot_common::ConsensusVote& vote);

    // Get the agreed strategy using Weighted Majority Voting
    char getAgreedStrategy(char local_strategy, float local_confidence);

private:
    int my_id_;
    std::map<int, nubot_common::ConsensusVote> votes_;
    ros::Time last_vote_time_;
};

}

#endif // _NUBOT_CONSENSUS_H
