// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {GivingFund} from "./GivingFund.sol";
import {NonprofitRegistry} from "./NonprofitRegistry.sol";

/// @title GivingFundFactory
/// @notice Deploys one self-custodial GivingFund per advisor.
contract GivingFundFactory {
    address public immutable token;
    NonprofitRegistry public immutable registry;

    mapping(address => address[]) private _fundsByAdvisor;
    mapping(address => bool) public isFund;

    event FundCreated(address indexed advisor, address indexed fund, string name);

    error ZeroAddress();

    constructor(address token_, address registry_) {
        if (token_ == address(0) || registry_ == address(0)) revert ZeroAddress();
        token = token_;
        registry = NonprofitRegistry(registry_);
    }

    function createFund(string calldata name) external returns (address fund) {
        fund = address(new GivingFund(token, address(registry), msg.sender, name));
        isFund[fund] = true;
        _fundsByAdvisor[msg.sender].push(fund);
        emit FundCreated(msg.sender, fund, name);
    }

    function fundsOf(address advisor) external view returns (address[] memory) {
        return _fundsByAdvisor[advisor];
    }

    function fundCount(address advisor) external view returns (uint256) {
        return _fundsByAdvisor[advisor].length;
    }
}
