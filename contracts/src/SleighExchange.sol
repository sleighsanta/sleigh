// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {SleighBase} from "./SleighBase.sol";

/// @title SleighExchange
/// @notice A Secret Santa gift exchange settled on chain. Every member puts in the same asset and the same amount. After the
///         join window closes, members reveal the secret behind their commitment; the revealed secrets form the seed of an
///         on-chain shuffle, and each revealed member gives to the next one in the shuffled loop (a permutation with no fixed
///         point, so nobody receives their own gift). Anyone may call distribute() after the reveal deadline.
///
///         Everyone who reveals gets exactly one gift of the same amount from another member: there are no winners and no
///         prizes. A member who does not reveal loses the right to receive and gets their own gift back.
///
///         Honest limit: the last member to reveal can see every earlier secret and choose not to reveal, which changes the
///         result (at the price of leaving the exchange). Who gives to whom is public once distribute() runs.
/// @dev No owner, no fee, no pause, no upgrade. The creator has no power over an exchange after create().
contract SleighExchange is SleighBase {
    enum Status {
        None,
        Open,
        Delivered,
        Refunded
    }

    struct Exchange {
        address asset;
        uint40 joinDeadline;
        uint40 revealDeadline;
        uint8 maxMembers;
        uint8 members;
        uint8 revealed;
        Status status;
        address creator;
        address inviteKey; // address(0) = open to anyone who has the page; otherwise a join needs the invite key's signature
        uint256 amount;
        bytes32 mix; // XOR of keccak256(member, secret) over revealed members; order independent
    }

    struct Member {
        bytes32 commit;
        bytes32 secret; // kept once revealed, so anyone can recompute the draw from contract state alone
        uint8 index; // position in the member list + 1 (0 = not a member)
        bool revealed;
    }

    uint256 public constant MAX_MEMBERS = 40;
    uint256 public constant MIN_JOIN_WINDOW = 10 minutes;
    uint256 public constant MAX_JOIN_AHEAD = 400 days;
    uint256 public constant MIN_REVEAL_WINDOW = 1 hours;
    uint256 public constant MAX_REVEAL_WINDOW = 14 days;
    uint256 public constant MAX_TITLE_BYTES = 64;
    uint256 public constant MAX_NOTE_BYTES = 140;
    bytes32 public constant INVITE_TAG = keccak256("SLEIGH invite v1");

    uint256 public exchangeCount;
    /// @notice Exchanges settled so far, by outcome.
    uint256 public deliveredCount;
    uint256 public refundedCount;
    /// @notice Gifts delivered to a receiver in a drawn loop (all exchanges).
    uint256 public giftsDelivered;
    mapping(uint256 => string) public titleOf;
    /// @notice Optional public note a member attached at join; it travels with that member's gift.
    mapping(uint256 => mapping(address => string)) public noteOf;
    mapping(uint256 => Exchange) internal _ex;
    mapping(uint256 => address[]) internal _list;
    mapping(uint256 => mapping(address => Member)) public memberOf;
    /// @notice Deposits still inside open exchanges, per token.
    mapping(address => uint256) public lockedTotal;
    /// @notice Gifts or refunds that could not be delivered (paused token, blocked receiver): token => receiver => amount.
    mapping(address => mapping(address => uint256)) public held;
    mapping(address => uint256) public heldTotal;

    event Created(
        uint256 indexed id,
        address indexed creator,
        address indexed asset,
        uint256 amount,
        uint40 joinDeadline,
        uint40 revealDeadline,
        uint8 maxMembers,
        address inviteKey,
        string title
    );
    event Joined(uint256 indexed id, address indexed member, bytes32 commit, string note);
    event Left(uint256 indexed id, address indexed member);
    event Revealed(uint256 indexed id, address indexed member, bytes32 secret);
    event Seeded(uint256 indexed id, bytes32 seed, uint256 revealed, uint256 members);
    event Paired(uint256 indexed id, address indexed giver, address indexed receiver, uint256 amount, bool delivered);
    event Refunded(uint256 indexed id, address indexed member, uint256 amount, bool delivered);
    event Closed(uint256 indexed id, Status status);
    event HeldClaimed(address indexed token, address indexed to, uint256 amount);

    error BadParams();
    error UnknownExchange(uint256 id);
    error NotOpen(uint256 id);
    error JoinClosed(uint256 id);
    error Full(uint256 id);
    error AlreadyMember(uint256 id);
    error NotMember(uint256 id);
    error NotRevealWindow(uint256 id);
    error AlreadyRevealed(uint256 id);
    error WrongSecret(uint256 id);
    error TooEarly(uint256 id);
    error NothingHeld();

    constructor(address usdg_, bytes32 stockProxyCodehash_) SleighBase(usdg_, stockProxyCodehash_) {}

    // ------------------------------------------------------------------ views

    function getExchange(uint256 id) external view returns (Exchange memory) {
        return _ex[id];
    }

    function membersOf(uint256 id) external view returns (address[] memory) {
        return _list[id];
    }

    /// @notice Every member with their reveal status and revealed secret (zero until revealed), in member-list order.
    ///         Enough to recompute seedOf() and loopOf() off chain without reading any event.
    function revealsOf(uint256 id)
        external
        view
        returns (address[] memory members, bool[] memory revealed, bytes32[] memory secrets)
    {
        members = _list[id];
        uint256 n = members.length;
        revealed = new bool[](n);
        secrets = new bytes32[](n);
        for (uint256 i; i < n; ++i) {
            Member storage m = memberOf[id][members[i]];
            revealed[i] = m.revealed;
            secrets[i] = m.secret;
        }
    }

    /// @notice What a member commits to at join: keccak256(abi.encode(id, member, secret)).
    function commitOf(uint256 id, address member, bytes32 secret) public pure returns (bytes32) {
        return keccak256(abi.encode(id, member, secret));
    }

    /// @notice Digest the invite key signs (EIP-191 personal message over these 32 bytes) to let `member` join `id`.
    function inviteDigest(uint256 id, address member) public view returns (bytes32) {
        return keccak256(abi.encode(INVITE_TAG, block.chainid, address(this), id, member));
    }

    /// @notice Seed of the shuffle from the current mix (final once the reveal window has closed).
    function seedOf(uint256 id) public view returns (bytes32) {
        return keccak256(abi.encode(id, _ex[id].mix));
    }

    /// @notice The loop the contract will use (or used): givers[i] gives to givers[(i + 1) % n]. Revealed members only,
    ///         in member-list order before the shuffle. Anyone can recompute this off chain from the Revealed events.
    function loopOf(uint256 id) public view returns (address[] memory order) {
        address[] storage list = _list[id];
        uint256 n = _ex[id].revealed;
        order = new address[](n);
        uint256 k;
        for (uint256 i; i < list.length; ++i) {
            if (memberOf[id][list[i]].revealed) order[k++] = list[i];
        }
        bytes32 seed = seedOf(id);
        for (uint256 i = n; i > 1; --i) {
            uint256 j = uint256(keccak256(abi.encode(seed, i - 1))) % i;
            (order[i - 1], order[j]) = (order[j], order[i - 1]);
        }
    }

    // ------------------------------------------------------------------ lifecycle

    /// @notice Opens a new exchange. The creator is not a member unless they also join, and has no power afterwards.
    /// @param joinDeadline unix seconds; joins close here and the reveal window opens.
    /// @param revealDeadline unix seconds; reveals close here and distribute() becomes callable (the delivery time).
    function create(
        address asset,
        uint256 amount,
        uint40 joinDeadline,
        uint40 revealDeadline,
        uint8 maxMembers,
        address inviteKey,
        string calldata title
    ) external returns (uint256 id) {
        _requireGiftAsset(asset);
        if (
            amount == 0 || joinDeadline < block.timestamp + MIN_JOIN_WINDOW
                || joinDeadline > block.timestamp + MAX_JOIN_AHEAD || revealDeadline < joinDeadline + MIN_REVEAL_WINDOW
                || revealDeadline > joinDeadline + MAX_REVEAL_WINDOW || maxMembers < 2 || maxMembers > MAX_MEMBERS
                || bytes(title).length > MAX_TITLE_BYTES
        ) revert BadParams();
        id = ++exchangeCount;
        _ex[id] = Exchange({
            asset: asset,
            joinDeadline: joinDeadline,
            revealDeadline: revealDeadline,
            maxMembers: maxMembers,
            members: 0,
            revealed: 0,
            status: Status.Open,
            creator: msg.sender,
            inviteKey: inviteKey,
            amount: amount,
            mix: bytes32(0)
        });
        if (bytes(title).length != 0) titleOf[id] = title;
        emit Created(id, msg.sender, asset, amount, joinDeadline, revealDeadline, maxMembers, inviteKey, title);
    }

    /// @notice Joins with a commitment and deposits the gift (approve the asset first).
    /// @param inviteSig the invite key's signature over inviteDigest(id, msg.sender); empty for open exchanges.
    /// @param note optional public note that travels with your gift (readable by anyone from the moment you join).
    function join(uint256 id, bytes32 commit, bytes calldata inviteSig, string calldata note) external nonReentrant {
        Exchange storage e = _open(id);
        if (block.timestamp >= e.joinDeadline) revert JoinClosed(id);
        if (e.members >= e.maxMembers) revert Full(id);
        if (memberOf[id][msg.sender].index != 0) revert AlreadyMember(id);
        if (commit == bytes32(0) || bytes(note).length > MAX_NOTE_BYTES) revert BadParams();
        if (e.inviteKey != address(0) && _recover(inviteDigest(id, msg.sender), inviteSig) != e.inviteKey) {
            revert BadSignature();
        }
        _list[id].push(msg.sender);
        e.members += 1;
        memberOf[id][msg.sender] = Member({commit: commit, secret: bytes32(0), index: e.members, revealed: false});
        if (bytes(note).length != 0) noteOf[id][msg.sender] = note;
        lockedTotal[e.asset] += e.amount;
        _pullExact(e.asset, msg.sender, address(this), e.amount);
        emit Joined(id, msg.sender, commit, note);
    }

    /// @notice Leaves before the join deadline and takes the deposit back.
    function leave(uint256 id) external nonReentrant {
        Exchange storage e = _open(id);
        if (block.timestamp >= e.joinDeadline) revert JoinClosed(id);
        Member memory m = memberOf[id][msg.sender];
        if (m.index == 0) revert NotMember(id);
        address[] storage list = _list[id];
        address last = list[list.length - 1];
        list[m.index - 1] = last;
        memberOf[id][last].index = m.index;
        list.pop();
        delete memberOf[id][msg.sender];
        delete noteOf[id][msg.sender];
        e.members -= 1;
        lockedTotal[e.asset] -= e.amount;
        _pushStrict(e.asset, msg.sender, e.amount);
        emit Left(id, msg.sender);
    }

    /// @notice Reveals a member's secret inside the reveal window. Anyone holding the secret may submit it; it only counts
    ///         for the member it was committed for.
    function reveal(uint256 id, address member, bytes32 secret) external {
        Exchange storage e = _open(id);
        if (block.timestamp < e.joinDeadline || block.timestamp >= e.revealDeadline) revert NotRevealWindow(id);
        Member storage m = memberOf[id][member];
        if (m.index == 0) revert NotMember(id);
        if (m.revealed) revert AlreadyRevealed(id);
        if (commitOf(id, member, secret) != m.commit) revert WrongSecret(id);
        m.revealed = true;
        m.secret = secret;
        e.revealed += 1;
        e.mix ^= keccak256(abi.encode(member, secret));
        emit Revealed(id, member, secret);
    }

    /// @notice Settles an exchange. Anyone may call it once the reveal deadline has passed (or once the join deadline has
    ///         passed with fewer than two members). With two or more revealed members it pairs and delivers; members who did
    ///         not reveal get their own gift back. With fewer than two revealed members everyone gets their own gift back.
    ///         A delivery that fails (paused token, blocked receiver) is kept for that receiver in `held`.
    function distribute(uint256 id) external nonReentrant {
        Exchange storage e = _open(id);
        bool tooFew = e.members < 2;
        if (tooFew ? block.timestamp < e.joinDeadline : block.timestamp < e.revealDeadline) revert TooEarly(id);
        address asset = e.asset;
        uint256 amount = e.amount;
        address[] storage list = _list[id];
        lockedTotal[asset] -= amount * list.length;

        if (tooFew || e.revealed < 2) {
            e.status = Status.Refunded;
            refundedCount += 1;
            for (uint256 i; i < list.length; ++i) {
                emit Refunded(id, list[i], amount, _deliver(asset, list[i], amount));
            }
            emit Closed(id, Status.Refunded);
            return;
        }

        e.status = Status.Delivered;
        deliveredCount += 1;
        emit Seeded(id, seedOf(id), e.revealed, list.length);
        address[] memory order = loopOf(id);
        uint256 n = order.length;
        giftsDelivered += n;
        for (uint256 i; i < n; ++i) {
            address receiver = order[(i + 1) % n];
            emit Paired(id, order[i], receiver, amount, _deliver(asset, receiver, amount));
        }
        for (uint256 i; i < list.length; ++i) {
            if (!memberOf[id][list[i]].revealed) {
                emit Refunded(id, list[i], amount, _deliver(asset, list[i], amount));
            }
        }
        emit Closed(id, Status.Delivered);
    }

    /// @notice Collects a gift or refund that could not be delivered earlier. Pays only the caller (an issuer's block on an
    ///         address is not routed around).
    function claimHeld(address token) external nonReentrant {
        uint256 amount = held[token][msg.sender];
        if (amount == 0) revert NothingHeld();
        held[token][msg.sender] = 0;
        heldTotal[token] -= amount;
        _pushStrict(token, msg.sender, amount);
        emit HeldClaimed(token, msg.sender, amount);
    }

    // ------------------------------------------------------------------ internal

    function _open(uint256 id) private view returns (Exchange storage e) {
        e = _ex[id];
        if (e.status == Status.None) revert UnknownExchange(id);
        if (e.status != Status.Open) revert NotOpen(id);
    }

    function _deliver(address token, address to, uint256 amount) private returns (bool ok) {
        ok = _pushSoft(token, to, amount);
        if (!ok) {
            held[token][to] += amount;
            heldTotal[token] += amount;
        }
    }
}
