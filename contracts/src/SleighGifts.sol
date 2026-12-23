// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {SleighBase} from "./SleighBase.sol";

/// @title SleighGifts
/// @notice Two ways to give USDG or official stock tokens on Robinhood Chain:
///         1. send(): one transaction, many rows. Each row moves tokens straight from the sender's wallet to the receiver
///            (transferFrom under the sender's own approval). This contract never holds them.
///         2. link(): a claim link for a friend without an address yet. The tokens wait here under a one-time claim key whose
///            private half lives only in the link (URL fragment). Whoever holds the link signs "pay to <address>"; after the
///            expiry, the unclaimed tokens can only go back to the sender.
/// @dev No owner, no fee, no pause, no upgrade. Every rule is enforced here; the site adds nothing on top.
contract SleighGifts is SleighBase {
    struct Row {
        address token;
        address to;
        uint256 amount;
    }

    enum LinkState {
        None,
        Open,
        Claimed,
        Reclaimed
    }

    struct Link {
        address sender;
        uint64 expiry;
        LinkState state;
        address token;
        uint256 amount;
    }

    uint256 public constant MAX_ROWS = 100;
    uint256 public constant MAX_NOTE_BYTES = 160;
    uint256 public constant MIN_LINK_LIFETIME = 1 hours;
    uint256 public constant MAX_LINK_LIFETIME = 90 days;
    uint256 public constant MAX_LINKS_PER_CALL = 50;
    bytes32 public constant CLAIM_TAG = keccak256("SLEIGH claim v1");

    /// @notice Number of send() batches so far; the id of the next batch is batches + 1.
    uint256 public batches;
    /// @notice Rows delivered by send() so far (one row = one gift to one receiver).
    uint256 public giftsSent;
    /// @notice Claim links created, claimed and returned to their sender so far.
    uint256 public linksCreated;
    uint256 public linksClaimed;
    uint256 public linksReclaimed;
    /// @notice Claim links by their one-time key address. A key can be used for one link, ever.
    mapping(address => Link) public links;
    /// @notice Tokens held for open links, per token (equals this contract's balance of that token).
    mapping(address => uint256) public openLinkTotal;

    event Batch(uint256 indexed batch, address indexed from, uint256 rows, string note);
    event Gift(uint256 indexed batch, address indexed from, address indexed to, address token, uint256 amount);
    event LinkCreated(address indexed key, address indexed sender, address indexed token, uint256 amount, uint64 expiry);
    event LinkClaimed(address indexed key, address indexed to, address indexed token, uint256 amount);
    event LinkReclaimed(address indexed key, address indexed sender, address indexed token, uint256 amount);

    error EmptyBatch();
    error TooManyRows();
    error NoteTooLong();
    error BadRow(uint256 index);
    error BadExpiry();
    error KeyUsed(address key);
    error LinkNotOpen(address key);
    error LinkExpired(address key);
    error LinkNotExpired(address key);

    constructor(address usdg_, bytes32 stockProxyCodehash_) SleighBase(usdg_, stockProxyCodehash_) {}

    // ------------------------------------------------------------------ send

    /// @notice Sends every row from the caller's wallet to its receiver in one transaction. All rows succeed or none do.
    /// @param note Optional public note stored in the Batch event (on chain and readable by anyone).
    function send(Row[] calldata rows, string calldata note) external nonReentrant returns (uint256 batch) {
        uint256 n = rows.length;
        if (n == 0) revert EmptyBatch();
        if (n > MAX_ROWS) revert TooManyRows();
        if (bytes(note).length > MAX_NOTE_BYTES) revert NoteTooLong();
        batch = ++batches;
        address lastToken;
        for (uint256 i; i < n; ++i) {
            Row calldata row = rows[i];
            if (row.to == address(0) || row.to == address(this) || row.to == msg.sender || row.amount == 0) {
                revert BadRow(i);
            }
            if (row.token != lastToken) {
                _requireGiftAsset(row.token);
                lastToken = row.token;
            }
            _pullExact(row.token, msg.sender, row.to, row.amount);
            emit Gift(batch, msg.sender, row.to, row.token, row.amount);
        }
        giftsSent += n;
        emit Batch(batch, msg.sender, n, note);
    }

    // ------------------------------------------------------------------ claim links

    /// @notice Creates one claim link. `key` is the address of a fresh one-time key made in the sender's browser.
    function link(address token, uint256 amount, address key, uint64 expiry) external nonReentrant {
        _requireGiftAsset(token);
        _checkExpiry(expiry);
        _open(token, amount, key, expiry);
        _pullExact(token, msg.sender, address(this), amount);
    }

    /// @notice Creates several links of the same token and amount in one transaction (one key per link).
    function linkMany(address token, uint256 amount, address[] calldata keys, uint64 expiry) external nonReentrant {
        uint256 n = keys.length;
        if (n == 0) revert EmptyBatch();
        if (n > MAX_LINKS_PER_CALL) revert TooManyRows();
        _requireGiftAsset(token);
        _checkExpiry(expiry);
        for (uint256 i; i < n; ++i) {
            _open(token, amount, keys[i], expiry);
        }
        _pullExact(token, msg.sender, address(this), amount * n);
    }

    /// @notice Digest the claim key signs (EIP-191 personal message over these 32 bytes) to pay an open link to `to`.
    function claimDigest(address key, address to) public view returns (bytes32) {
        return keccak256(abi.encode(CLAIM_TAG, block.chainid, address(this), key, to));
    }

    /// @notice Pays an open, unexpired link to `to`. Anyone may submit; the signature fixes the receiver, so a copied
    ///         transaction can only pay the same address.
    function claim(address key, address to, bytes calldata sig) external nonReentrant {
        Link storage l = links[key];
        if (l.state != LinkState.Open) revert LinkNotOpen(key);
        if (block.timestamp >= l.expiry) revert LinkExpired(key);
        if (to == address(0) || to == address(this)) revert BadRow(0);
        if (_recover(claimDigest(key, to), sig) != key) revert BadSignature();
        l.state = LinkState.Claimed;
        linksClaimed += 1;
        address token = l.token;
        uint256 amount = l.amount;
        openLinkTotal[token] -= amount;
        _pushStrict(token, to, amount);
        emit LinkClaimed(key, to, token, amount);
    }

    /// @notice After expiry, returns an unclaimed link to its sender. Anyone may call; the tokens can only go to the sender.
    function reclaim(address key) external nonReentrant {
        Link storage l = links[key];
        if (l.state != LinkState.Open) revert LinkNotOpen(key);
        if (block.timestamp < l.expiry) revert LinkNotExpired(key);
        l.state = LinkState.Reclaimed;
        linksReclaimed += 1;
        address token = l.token;
        uint256 amount = l.amount;
        openLinkTotal[token] -= amount;
        _pushStrict(token, l.sender, amount);
        emit LinkReclaimed(key, l.sender, token, amount);
    }

    function _checkExpiry(uint64 expiry) private view {
        if (expiry < block.timestamp + MIN_LINK_LIFETIME || expiry > block.timestamp + MAX_LINK_LIFETIME) {
            revert BadExpiry();
        }
    }

    function _open(address token, uint256 amount, address key, uint64 expiry) private {
        if (key == address(0) || amount == 0) revert BadRow(0);
        if (links[key].state != LinkState.None) revert KeyUsed(key);
        links[key] = Link({sender: msg.sender, expiry: expiry, state: LinkState.Open, token: token, amount: amount});
        openLinkTotal[token] += amount;
        linksCreated += 1;
        emit LinkCreated(key, msg.sender, token, amount, expiry);
    }
}
