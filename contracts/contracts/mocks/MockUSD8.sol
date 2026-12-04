// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @dev Unit-test only. The authorization path skips signature checks so tests can
///      exercise the fund's EIP-3009 call without a full token implementation.
contract MockUSD8 is ERC20 {
    mapping(address => mapping(bytes32 => bool)) public authorizationState;

    constructor() ERC20("Test USD8", "tUSD8") {}

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function receiveWithAuthorization(
        address from,
        address to,
        uint256 value,
        uint256,
        uint256,
        bytes32 nonce,
        uint8,
        bytes32,
        bytes32
    ) external {
        require(msg.sender == to, "caller must be recipient");
        require(!authorizationState[from][nonce], "authorization used");
        authorizationState[from][nonce] = true;
        _transfer(from, to, value);
    }
}
