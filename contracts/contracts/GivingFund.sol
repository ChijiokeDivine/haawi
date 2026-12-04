// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {NonprofitRegistry} from "./NonprofitRegistry.sol";

interface IERC3009 {
    function receiveWithAuthorization(
        address from,
        address to,
        uint256 value,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 nonce,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external;
}

/// @title GivingFund
/// @notice A self-custodial, donor-advised giving fund. The advisor can deposit,
///         withdraw before a grant, and send grants to active nonprofits.
///         Grants can also be authorized off-chain with EIP-712 and relayed by anyone.
contract GivingFund is ReentrancyGuard, EIP712 {
    using SafeERC20 for IERC20;

    bytes32 public constant GRANT_TYPEHASH =
        keccak256(
            "Grant(address fund,address nonprofit,uint256 amount,bytes32 grantId,bytes32 memoHash,uint256 nonce,uint256 deadline)"
        );

    IERC20 public immutable token;
    NonprofitRegistry public immutable registry;
    address public immutable factory;
    address public immutable advisor;
    string public name;

    uint256 public totalDeposited;
    uint256 public totalGranted;
    mapping(bytes32 => bool) public executed;
    mapping(address => uint256) public nonces;

    event Deposited(address indexed from, uint256 amount);
    event Withdrawn(address indexed to, uint256 amount);
    event GrantPaid(
        bytes32 indexed grantId,
        address indexed advisor,
        address indexed nonprofit,
        address payout,
        uint256 amount,
        bytes32 memoHash
    );

    error NotAdvisor();
    error ZeroAmount();
    error ZeroAddress();
    error GrantAlreadyExecuted();
    error NonprofitInactive();
    error InsufficientBalance();
    error Expired();
    error InvalidSignature();
    error InvalidGrantId();

    constructor(
        address token_,
        address registry_,
        address advisor_,
        string memory name_
    ) EIP712("Haawi Giving Fund", "1") {
        if (token_ == address(0) || registry_ == address(0) || advisor_ == address(0)) {
            revert ZeroAddress();
        }
        token = IERC20(token_);
        registry = NonprofitRegistry(registry_);
        advisor = advisor_;
        factory = msg.sender;
        name = name_;
    }

    modifier onlyAdvisor() {
        if (msg.sender != advisor) revert NotAdvisor();
        _;
    }

    function deposit(uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        token.safeTransferFrom(msg.sender, address(this), amount);
        totalDeposited += amount;
        emit Deposited(msg.sender, amount);
    }

    /// @notice Pull tUSD8 with an EIP-3009 authorization. Anyone can relay this.
    function depositWithAuthorization(
        address from,
        uint256 amount,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 authNonce,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        IERC3009(address(token)).receiveWithAuthorization(
            from,
            address(this),
            amount,
            validAfter,
            validBefore,
            authNonce,
            v,
            r,
            s
        );
        totalDeposited += amount;
        emit Deposited(from, amount);
    }

    function withdraw(uint256 amount) external onlyAdvisor nonReentrant {
        if (amount == 0) revert ZeroAmount();
        if (token.balanceOf(address(this)) < amount) revert InsufficientBalance();
        token.safeTransfer(advisor, amount);
        emit Withdrawn(advisor, amount);
    }

    function grant(
        address nonprofit,
        uint256 amount,
        bytes32 grantId,
        bytes32 memoHash
    ) external onlyAdvisor nonReentrant {
        _grant(nonprofit, amount, grantId, memoHash);
    }

    /// @notice Execute a grant authorized by the advisor's EIP-712 signature.
    function grantBySig(
        address nonprofit,
        uint256 amount,
        bytes32 grantId,
        bytes32 memoHash,
        uint256 deadline,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external nonReentrant {
        if (block.timestamp > deadline) revert Expired();

        uint256 nonce = nonces[advisor]++;
        bytes32 digest = _hashTypedDataV4(
            keccak256(
                abi.encode(
                    GRANT_TYPEHASH,
                    address(this),
                    nonprofit,
                    amount,
                    grantId,
                    memoHash,
                    nonce,
                    deadline
                )
            )
        );
        if (ECDSA.recover(digest, v, r, s) != advisor) revert InvalidSignature();

        _grant(nonprofit, amount, grantId, memoHash);
    }

    function _grant(
        address nonprofit,
        uint256 amount,
        bytes32 grantId,
        bytes32 memoHash
    ) internal {
        if (amount == 0) revert ZeroAmount();
        if (grantId == bytes32(0)) revert InvalidGrantId();
        if (executed[grantId]) revert GrantAlreadyExecuted();
        if (!registry.isActive(nonprofit)) revert NonprofitInactive();

        address payout = registry.payoutOf(nonprofit);
        if (payout == address(0)) revert ZeroAddress();
        if (token.balanceOf(address(this)) < amount) revert InsufficientBalance();

        executed[grantId] = true;
        totalGranted += amount;
        token.safeTransfer(payout, amount);

        emit GrantPaid(grantId, advisor, nonprofit, payout, amount, memoHash);
    }

    function balance() external view returns (uint256) {
        return token.balanceOf(address(this));
    }

    function grantDigest(
        address nonprofit,
        uint256 amount,
        bytes32 grantId,
        bytes32 memoHash,
        uint256 nonce,
        uint256 deadline
    ) external view returns (bytes32) {
        return
            _hashTypedDataV4(
                keccak256(
                    abi.encode(
                        GRANT_TYPEHASH,
                        address(this),
                        nonprofit,
                        amount,
                        grantId,
                        memoHash,
                        nonce,
                        deadline
                    )
                )
            );
    }
}
