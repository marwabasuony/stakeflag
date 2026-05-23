// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title StakeFlag — Stake USDC on controversial claims
contract StakeFlag {
    enum Outcome { Open, Upheld, Rejected }

    struct Flag {
        address flagger;
        string claim;
        string evidence;
        uint256 stakeFor;  // flagger stake
        uint256 stakeAgainst; // challenger stakes
        uint256 deadline;
        Outcome outcome;
        uint256 createdAt;
        address[] challengers;
        mapping(address => uint256) challengerStakes;
    }

    uint256 public totalFlags;
    mapping(uint256 => Flag) private flags;
    mapping(address => uint256[]) public myFlags;
    mapping(address => uint256[]) public myChallenges;

    event Flagged(uint256 indexed id, address flagger, string claim, uint256 stake, uint256 deadline);
    event Challenged(uint256 indexed id, address challenger, uint256 stake);
    event Resolved(uint256 indexed id, Outcome outcome);

    function flag(string calldata claim, string calldata evidence, uint256 deadlineHours) external payable returns (uint256) {
        require(msg.value > 0, "Need stake");
        require(bytes(claim).length > 0, "No claim");
        require(deadlineHours >= 1 && deadlineHours <= 168, "1-168 hours");
        uint256 id = totalFlags++;
        flags[id].flagger = msg.sender;
        flags[id].claim = claim;
        flags[id].evidence = evidence;
        flags[id].stakeFor = msg.value;
        flags[id].deadline = block.timestamp + deadlineHours * 1 hours;
        flags[id].outcome = Outcome.Open;
        flags[id].createdAt = block.timestamp;
        myFlags[msg.sender].push(id);
        emit Flagged(id, msg.sender, claim, msg.value, flags[id].deadline);
        return id;
    }

    function challenge(uint256 id) external payable {
        Flag storage f = flags[id];
        require(f.outcome == Outcome.Open, "Not open");
        require(block.timestamp <= f.deadline, "Deadline passed");
        require(msg.value > 0, "Need stake");
        require(f.flagger != msg.sender, "Cannot challenge own flag");
        if (f.challengerStakes[msg.sender] == 0) {
            f.challengers.push(msg.sender);
            myChallenges[msg.sender].push(id);
        }
        f.challengerStakes[msg.sender] += msg.value;
        f.stakeAgainst += msg.value;
        emit Challenged(id, msg.sender, msg.value);
    }

    function resolve(uint256 id, bool upheld) external {
        Flag storage f = flags[id];
        require(block.timestamp > f.deadline, "Not expired");
        require(f.outcome == Outcome.Open, "Already resolved");
        require(f.flagger == msg.sender, "Not flagger");
        f.outcome = upheld ? Outcome.Upheld : Outcome.Rejected;
        if (upheld) {
            // Flagger wins all challenger stakes
            uint256 total = f.stakeFor + f.stakeAgainst;
            (bool ok,) = f.flagger.call{value: total}("");
            require(ok, "Pay flagger failed");
        } else {
            // Challengers split flagger stake proportionally
            uint256 pot = f.stakeFor;
            for (uint256 i = 0; i < f.challengers.length; i++) {
                address c = f.challengers[i];
                uint256 refund = f.challengerStakes[c] + (pot * f.challengerStakes[c] / f.stakeAgainst);
                (bool ok,) = c.call{value: refund}("");
                require(ok, "Refund failed");
            }
        }
        emit Resolved(id, f.outcome);
    }

    function getFlag(uint256 id) external view returns (
        address flagger, string memory claim, string memory evidence,
        uint256 stakeFor, uint256 stakeAgainst, uint256 deadline,
        uint8 outcome, uint256 createdAt, uint256 challengerCount
    ) {
        Flag storage f = flags[id];
        return (f.flagger, f.claim, f.evidence, f.stakeFor, f.stakeAgainst,
                f.deadline, uint8(f.outcome), f.createdAt, f.challengers.length);
    }

    function myStakeInChallenge(uint256 id) external view returns (uint256) {
        return flags[id].challengerStakes[msg.sender];
    }

    function getMyFlagIds() external view returns (uint256[] memory) { return myFlags[msg.sender]; }
    function getMyChallengeIds() external view returns (uint256[] memory) { return myChallenges[msg.sender]; }
    function total() external view returns (uint256) { return totalFlags; }
}
