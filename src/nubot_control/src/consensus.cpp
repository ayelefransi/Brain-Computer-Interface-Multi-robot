#include "consensus.hpp"
#include <iostream>

using namespace nubot;

Consensus::Consensus(int my_id) : my_id_(my_id) {
}

Consensus::~Consensus() {
}

void Consensus::updateVote(const nubot_common::ConsensusVote& vote) {
    // Basic outlier/fault rejection
    if (vote.is_faulty) return;
    
    votes_[vote.robot_id] = vote;
    last_vote_time_ = ros::Time::now();
}

char Consensus::getAgreedStrategy(char local_strategy, float local_confidence) {
    std::map<char, float> strategy_weights;
    
    // Add local vote
    strategy_weights[local_strategy] = local_confidence;
    
    // Add peer votes
    for (std::map<int, nubot_common::ConsensusVote>::const_iterator it = votes_.begin();
         it != votes_.end(); ++it) {
        strategy_weights[it->second.strategy] += it->second.confidence_score;
    }
    
    char best_strategy = local_strategy;
    float max_weight = -1.0;
    
    for (std::map<char, float>::const_iterator it = strategy_weights.begin();
         it != strategy_weights.end(); ++it) {
        if (it->second > max_weight) {
            max_weight = it->second;
            best_strategy = it->first;
        }
    }
    
    return best_strategy;
}
