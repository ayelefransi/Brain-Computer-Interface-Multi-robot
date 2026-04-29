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
    for (auto const& [robot_id, vote] : votes_) {
        // Simple age out mechanism could be added here
        strategy_weights[vote.strategy] += vote.confidence_score;
    }
    
    char best_strategy = local_strategy;
    float max_weight = -1.0;
    
    for (auto const& [strategy, weight] : strategy_weights) {
        if (weight > max_weight) {
            max_weight = weight;
            best_strategy = strategy;
        }
    }
    
    return best_strategy;
}
