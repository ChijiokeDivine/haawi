// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title NonprofitRegistry
/// @notice Permissionless registry of nonprofits. The registering address is the
///         nonprofit's on-chain identity; it can point payouts at a separate wallet.
contract NonprofitRegistry {
    struct Nonprofit {
        address admin;
        address payout;
        bytes32 metadataHash;
        string metadataURI;
        bool active;
        uint64 registeredAt;
        uint64 updatedAt;
    }

    error AlreadyRegistered();
    error NotRegistered();
    error ZeroAddress();
    error EmptyMetadata();

    mapping(address => Nonprofit) private _nonprofits;
    address[] private _admins;

    event NonprofitRegistered(
        address indexed admin,
        address indexed payout,
        bytes32 metadataHash,
        string metadataURI
    );
    event NonprofitUpdated(
        address indexed admin,
        address indexed payout,
        bytes32 metadataHash,
        string metadataURI
    );
    event NonprofitStatusChanged(address indexed admin, bool active);

    modifier onlyRegistered() {
        if (_nonprofits[msg.sender].admin == address(0)) revert NotRegistered();
        _;
    }

    function register(
        address payout,
        bytes32 metadataHash,
        string calldata metadataURI
    ) external {
        if (_nonprofits[msg.sender].admin != address(0)) revert AlreadyRegistered();
        if (payout == address(0)) revert ZeroAddress();
        if (metadataHash == bytes32(0)) revert EmptyMetadata();

        _nonprofits[msg.sender] = Nonprofit({
            admin: msg.sender,
            payout: payout,
            metadataHash: metadataHash,
            metadataURI: metadataURI,
            active: true,
            registeredAt: uint64(block.timestamp),
            updatedAt: uint64(block.timestamp)
        });
        _admins.push(msg.sender);

        emit NonprofitRegistered(msg.sender, payout, metadataHash, metadataURI);
    }

    function update(
        address payout,
        bytes32 metadataHash,
        string calldata metadataURI
    ) external onlyRegistered {
        if (payout == address(0)) revert ZeroAddress();
        if (metadataHash == bytes32(0)) revert EmptyMetadata();

        Nonprofit storage n = _nonprofits[msg.sender];
        n.payout = payout;
        n.metadataHash = metadataHash;
        n.metadataURI = metadataURI;
        n.updatedAt = uint64(block.timestamp);

        emit NonprofitUpdated(msg.sender, payout, metadataHash, metadataURI);
    }

    function setActive(bool active) external onlyRegistered {
        Nonprofit storage n = _nonprofits[msg.sender];
        n.active = active;
        n.updatedAt = uint64(block.timestamp);

        emit NonprofitStatusChanged(msg.sender, active);
    }

    function isActive(address admin) external view returns (bool) {
        return _nonprofits[admin].active;
    }

    function payoutOf(address admin) external view returns (address) {
        return _nonprofits[admin].payout;
    }

    function get(address admin) external view returns (Nonprofit memory) {
        return _nonprofits[admin];
    }

    function count() external view returns (uint256) {
        return _admins.length;
    }

    function adminAt(uint256 index) external view returns (address) {
        return _admins[index];
    }
}
