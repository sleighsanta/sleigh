// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {SleighSetup} from "./SleighBase.t.sol";
import {SleighExchange} from "../src/SleighExchange.sol";
import {SleighBase} from "../src/SleighBase.sol";
import {MockToken, MockFeeToken} from "./mocks/Tokens.sol";

contract SleighExchangeTest is SleighSetup {
    uint256 constant GIFT = 15e6; // 15 USDG

    function _full(uint256 n) internal returns (uint256 id, address[] memory m) {
        id = newExchange(GIFT, uint8(n));
        m = people(n);
        for (uint256 i; i < n; ++i) {
            fund(usdg, m[i], GIFT);
            joinAs(id, m[i]);
        }
    }

    // ---------------------------------------------------------------- create

    function test_create_rejects_bad_params() public {
        uint40 t = uint40(block.timestamp);
        vm.expectRevert(SleighExchange.BadParams.selector);
        ex.create(address(usdg), 0, t + DAY, t + 2 * DAY, 8, address(0), "");
        vm.expectRevert(SleighExchange.BadParams.selector);
        ex.create(address(usdg), 1, t + 5 minutes, t + 2 * DAY, 8, address(0), ""); // join window too short
        vm.expectRevert(SleighExchange.BadParams.selector);
        ex.create(address(usdg), 1, t + DAY, t + DAY + 30 minutes, 8, address(0), ""); // reveal window too short
        vm.expectRevert(SleighExchange.BadParams.selector);
        ex.create(address(usdg), 1, t + DAY, t + 16 * DAY, 8, address(0), ""); // reveal window too long
        vm.expectRevert(SleighExchange.BadParams.selector);
        ex.create(address(usdg), 1, t + DAY, t + 2 * DAY, 1, address(0), ""); // one member is no exchange
        vm.expectRevert(SleighExchange.BadParams.selector);
        ex.create(address(usdg), 1, t + DAY, t + 2 * DAY, 41, address(0), "");
        vm.expectRevert(SleighExchange.BadParams.selector);
        ex.create(address(usdg), 1, t + 401 days, t + 402 days, 8, address(0), "");
        vm.expectRevert(SleighExchange.BadParams.selector);
        ex.create(address(usdg), 1, t + DAY, t + 2 * DAY, 8, address(0), string(new bytes(65)));
    }

    function test_create_any_occasion_dates() public {
        // Christmas default, a birthday next spring and a New Year party all work: deadlines are free within the bounds.
        uint40 t = uint40(block.timestamp);
        ex.create(address(usdg), 1, 1_798_156_800 - 6 hours, 1_798_156_800, 8, address(0), "Christmas"); // 25 Dec 2026 00:00 UTC
        ex.create(address(usdg), 1, t + 120 days, t + 121 days, 8, address(0), "Birthday");
        ex.create(address(stock), 1e15, t + 9 days, t + 10 days, 8, address(0), "New Year");
        assertEq(ex.exchangeCount(), 3);
    }

    function test_lookalike_assets_rejected() public {
        uint40 t = uint40(block.timestamp);
        // Same symbol, different code: rejected by code hash, whatever its name says.
        MockFeeToken other = new MockFeeToken();
        vm.expectRevert(abi.encodeWithSelector(SleighBase.NotGiftAsset.selector, address(other)));
        ex.create(address(other), 1, t + DAY, t + 2 * DAY, 8, address(0), "");
        // Same proxy code but nothing minted: the shape of a look-alike someone initialised on the issuer's beacon.
        MockToken twin = new MockToken("NVIDIA \xe2\x80\xa2 Robinhood Token", "NVDA", 18);
        assertEq(address(twin).codehash, address(stock).codehash);
        assertFalse(ex.isGiftAsset(address(twin)));
        vm.expectRevert(abi.encodeWithSelector(SleighBase.NotGiftAsset.selector, address(twin)));
        ex.create(address(twin), 1, t + DAY, t + 2 * DAY, 8, address(0), "");
        assertFalse(ex.isGiftAsset(address(0)));
        assertFalse(ex.isGiftAsset(makeAddr("eoa")));
        assertTrue(ex.isGiftAsset(address(usdg)));
        assertTrue(ex.isGiftAsset(address(stock)));
    }

    // ---------------------------------------------------------------- join / leave

    function test_join_takes_exact_deposit_and_rejects_repeat() public {
        uint256 id = newExchange(GIFT, 4);
        address a = makeAddr("a");
        fund(usdg, a, 2 * GIFT);
        joinAs(id, a);
        assertEq(usdg.balanceOf(address(ex)), GIFT);
        assertEq(ex.lockedTotal(address(usdg)), GIFT);
        vm.prank(a);
        vm.expectRevert(abi.encodeWithSelector(SleighExchange.AlreadyMember.selector, id));
        ex.join(id, bytes32(uint256(1)), "", "");
    }

    function test_join_full_and_closed() public {
        (uint256 id,) = _full(2);
        address c = makeAddr("c");
        fund(usdg, c, GIFT);
        vm.prank(c);
        vm.expectRevert(abi.encodeWithSelector(SleighExchange.Full.selector, id));
        ex.join(id, bytes32(uint256(1)), "", "");
        uint256 id2 = newExchange(GIFT, 4);
        vm.warp(block.timestamp + DAY);
        vm.prank(c);
        vm.expectRevert(abi.encodeWithSelector(SleighExchange.JoinClosed.selector, id2));
        ex.join(id2, bytes32(uint256(1)), "", "");
    }

    function test_join_zero_commit_rejected() public {
        uint256 id = newExchange(GIFT, 4);
        address a = makeAddr("a");
        fund(usdg, a, GIFT);
        vm.prank(a);
        vm.expectRevert(SleighExchange.BadParams.selector);
        ex.join(id, bytes32(0), "", "");
    }

    function test_invite_key_required() public {
        (address key, uint256 pk) = makeAddrAndKey("invite");
        uint40 t = uint40(block.timestamp);
        uint256 id = ex.create(address(usdg), GIFT, t + DAY, t + 2 * DAY, 4, key, "Home");
        address a = makeAddr("a");
        address b = makeAddr("b");
        fund(usdg, a, GIFT);
        fund(usdg, b, GIFT);
        // No signature, or a signature made for someone else, is refused.
        vm.prank(a);
        vm.expectRevert(SleighBase.BadSignature.selector);
        ex.join(id, bytes32(uint256(1)), "", "");
        bytes memory forB = sign(pk, ex.inviteDigest(id, b));
        vm.prank(a);
        vm.expectRevert(SleighBase.BadSignature.selector);
        ex.join(id, bytes32(uint256(1)), forB, "");
        vm.prank(b);
        ex.join(id, bytes32(uint256(1)), forB, "Happy holidays");
        assertEq(ex.getExchange(id).members, 1);
    }

    function test_leave_before_deadline_refunds_and_keeps_list_consistent() public {
        (uint256 id, address[] memory m) = _full(3);
        vm.prank(m[0]);
        ex.leave(id);
        assertEq(usdg.balanceOf(m[0]), GIFT);
        address[] memory list = ex.membersOf(id);
        assertEq(list.length, 2);
        for (uint256 i; i < list.length; ++i) {
            (,, uint8 idx,) = ex.memberOf(id, list[i]);
            assertEq(idx, i + 1);
        }
        vm.warp(block.timestamp + DAY);
        vm.prank(m[1]);
        vm.expectRevert(abi.encodeWithSelector(SleighExchange.JoinClosed.selector, id));
        ex.leave(id);
    }

    // ---------------------------------------------------------------- reveal

    function test_reveal_window_and_wrong_secret() public {
        (uint256 id, address[] memory m) = _full(2);
        vm.expectRevert(abi.encodeWithSelector(SleighExchange.NotRevealWindow.selector, id));
        revealAs(id, m[0]); // still joining
        vm.warp(block.timestamp + DAY);
        vm.expectRevert(abi.encodeWithSelector(SleighExchange.WrongSecret.selector, id));
        ex.reveal(id, m[0], secretOf(m[1], id));
        revealAs(id, m[0]);
        vm.expectRevert(abi.encodeWithSelector(SleighExchange.AlreadyRevealed.selector, id));
        revealAs(id, m[0]);
        vm.expectRevert(abi.encodeWithSelector(SleighExchange.NotMember.selector, id));
        ex.reveal(id, makeAddr("stranger"), bytes32(0));
        vm.warp(block.timestamp + DAY);
        vm.expectRevert(abi.encodeWithSelector(SleighExchange.NotRevealWindow.selector, id));
        revealAs(id, m[1]);
    }

    function test_commit_is_bound_to_member_and_exchange() public {
        // Copying someone's commitment does not let you reveal their secret as yours.
        uint256 id = newExchange(GIFT, 4);
        address a = makeAddr("a");
        address b = makeAddr("b");
        fund(usdg, a, GIFT);
        fund(usdg, b, GIFT);
        joinAs(id, a);
        (bytes32 commitA,,,) = ex.memberOf(id, a);
        vm.prank(b);
        ex.join(id, commitA, "", "");
        vm.warp(block.timestamp + DAY);
        revealAs(id, a);
        vm.expectRevert(abi.encodeWithSelector(SleighExchange.WrongSecret.selector, id));
        ex.reveal(id, b, secretOf(a, id));
    }

    // ---------------------------------------------------------------- distribute

    function test_group_of_two_swaps() public {
        (uint256 id, address[] memory m) = _full(2);
        vm.warp(block.timestamp + DAY);
        revealAs(id, m[0]);
        revealAs(id, m[1]);
        vm.warp(block.timestamp + DAY);
        ex.distribute(id);
        address[] memory loop = ex.loopOf(id);
        assertEq(loop.length, 2);
        assertTrue(loop[0] != loop[1]);
        assertEq(usdg.balanceOf(m[0]), GIFT);
        assertEq(usdg.balanceOf(m[1]), GIFT);
        assertEq(usdg.balanceOf(address(ex)), 0);
        assertEq(uint8(ex.getExchange(id).status), uint8(SleighExchange.Status.Delivered));
    }

    function test_eight_members_each_gets_one_gift_from_someone_else() public {
        (uint256 id, address[] memory m) = _full(8);
        vm.warp(block.timestamp + DAY);
        for (uint256 i; i < 8; ++i) revealAs(id, m[i]);
        vm.warp(block.timestamp + DAY);
        vm.recordLogs();
        uint256 g = gasleft();
        ex.distribute(id);
        emit log_named_uint("gas distribute 8 members", g - gasleft());
        address[] memory loop = ex.loopOf(id);
        for (uint256 i; i < 8; ++i) {
            assertTrue(loop[i] != loop[(i + 1) % 8]);
            assertEq(usdg.balanceOf(m[i]), GIFT);
        }
        assertEq(usdg.balanceOf(address(ex)), 0);
        assertEq(ex.lockedTotal(address(usdg)), 0);
    }

    function test_non_revealer_loses_receiving_and_gets_own_gift_back() public {
        (uint256 id, address[] memory m) = _full(4);
        vm.warp(block.timestamp + DAY);
        revealAs(id, m[0]);
        revealAs(id, m[1]);
        revealAs(id, m[2]); // m[3] stays silent
        vm.warp(block.timestamp + DAY);
        ex.distribute(id);
        address[] memory loop = ex.loopOf(id);
        assertEq(loop.length, 3);
        for (uint256 i; i < 3; ++i) assertTrue(loop[i] != m[3]);
        for (uint256 i; i < 4; ++i) assertEq(usdg.balanceOf(m[i]), GIFT);
    }

    function test_last_revealer_can_change_the_result() public {
        // Documented limit: the outcome differs depending on whether the last member reveals.
        (uint256 id, address[] memory m) = _full(5);
        vm.warp(block.timestamp + DAY);
        for (uint256 i; i < 4; ++i) revealAs(id, m[i]);
        bytes32 withoutLast = ex.seedOf(id);
        revealAs(id, m[4]);
        assertTrue(ex.seedOf(id) != withoutLast);
    }

    function test_reveal_order_does_not_change_seed() public {
        (uint256 id, address[] memory m) = _full(3);
        uint256 id2 = newExchange(GIFT, 3);
        vm.warp(block.timestamp + DAY);
        for (uint256 i; i < 3; ++i) revealAs(id, m[i]);
        bytes32 mixA = ex.getExchange(id).mix;
        // same members, same secrets, other order -> same mix (different id, so compare the mix directly)
        bytes32 x;
        for (uint256 i = 3; i > 0; --i) x ^= keccak256(abi.encode(m[i - 1], secretOf(m[i - 1], id)));
        assertEq(mixA, x);
        id2;
    }

    function test_state_alone_recomputes_the_draw() public {
        (uint256 id, address[] memory m) = _full(5);
        assertEq(ex.titleOf(id), "Office party");
        vm.warp(block.timestamp + DAY);
        for (uint256 i; i < 4; ++i) revealAs(id, m[i]);
        (address[] memory who, bool[] memory rev, bytes32[] memory sec) = ex.revealsOf(id);
        bytes32 mix;
        for (uint256 i; i < who.length; ++i) {
            if (rev[i]) {
                assertEq(sec[i], secretOf(who[i], id));
                mix ^= keccak256(abi.encode(who[i], sec[i]));
            } else {
                assertEq(sec[i], bytes32(0));
            }
        }
        assertEq(keccak256(abi.encode(id, mix)), ex.seedOf(id));
        vm.warp(block.timestamp + DAY);
        ex.distribute(id);
        assertEq(ex.deliveredCount(), 1);
        assertEq(ex.giftsDelivered(), 4);
    }

    function test_note_kept_and_cleared_on_leave() public {
        uint256 id = newExchange(GIFT, 4);
        address a = makeAddr("a");
        fund(usdg, a, GIFT);
        vm.prank(a);
        ex.join(id, bytes32(uint256(7)), "", "Enjoy");
        assertEq(ex.noteOf(id, a), "Enjoy");
        vm.prank(a);
        ex.leave(id);
        assertEq(ex.noteOf(id, a), "");
        address b = makeAddr("b");
        fund(usdg, b, GIFT);
        vm.prank(b);
        vm.expectRevert(SleighExchange.BadParams.selector);
        ex.join(id, bytes32(uint256(7)), "", string(new bytes(141)));
    }

    function test_one_revealer_means_everyone_refunded() public {
        (uint256 id, address[] memory m) = _full(3);
        vm.warp(block.timestamp + DAY);
        revealAs(id, m[0]);
        vm.warp(block.timestamp + DAY);
        ex.distribute(id);
        assertEq(uint8(ex.getExchange(id).status), uint8(SleighExchange.Status.Refunded));
        for (uint256 i; i < 3; ++i) assertEq(usdg.balanceOf(m[i]), GIFT);
    }

    function test_too_few_members_refund_after_join_deadline() public {
        uint256 id = newExchange(GIFT, 4);
        address a = makeAddr("a");
        fund(usdg, a, GIFT);
        joinAs(id, a);
        vm.expectRevert(abi.encodeWithSelector(SleighExchange.TooEarly.selector, id));
        ex.distribute(id);
        vm.warp(block.timestamp + DAY);
        ex.distribute(id); // no need to wait for the reveal deadline
        assertEq(usdg.balanceOf(a), GIFT);
    }

    function test_distribute_once_and_not_early() public {
        (uint256 id, address[] memory m) = _full(2);
        vm.warp(block.timestamp + DAY);
        revealAs(id, m[0]);
        revealAs(id, m[1]);
        vm.expectRevert(abi.encodeWithSelector(SleighExchange.TooEarly.selector, id));
        ex.distribute(id); // everyone revealed, but delivery waits for the deadline
        vm.warp(block.timestamp + DAY);
        vm.prank(makeAddr("anyone"));
        ex.distribute(id);
        vm.expectRevert(abi.encodeWithSelector(SleighExchange.NotOpen.selector, id));
        ex.distribute(id);
        vm.expectRevert(abi.encodeWithSelector(SleighExchange.UnknownExchange.selector, 99));
        ex.distribute(99);
    }

    function test_blocked_receiver_does_not_stop_others_and_can_collect_later() public {
        (uint256 id, address[] memory m) = _full(3);
        vm.warp(block.timestamp + DAY);
        for (uint256 i; i < 3; ++i) revealAs(id, m[i]);
        vm.warp(block.timestamp + DAY);
        usdg.setBlocked(m[1], true);
        ex.distribute(id);
        assertEq(usdg.balanceOf(m[0]), GIFT);
        assertEq(usdg.balanceOf(m[2]), GIFT);
        assertEq(ex.held(address(usdg), m[1]), GIFT);
        assertEq(usdg.balanceOf(address(ex)), GIFT);
        vm.prank(m[1]);
        vm.expectRevert();
        ex.claimHeld(address(usdg)); // still blocked: nothing moves
        usdg.setBlocked(m[1], false);
        vm.prank(m[1]);
        ex.claimHeld(address(usdg));
        assertEq(usdg.balanceOf(m[1]), GIFT);
        assertEq(usdg.balanceOf(address(ex)), 0);
        vm.prank(m[1]);
        vm.expectRevert(SleighExchange.NothingHeld.selector);
        ex.claimHeld(address(usdg));
    }

    function test_paused_asset_holds_every_delivery() public {
        (uint256 id, address[] memory m) = _full(3);
        vm.warp(block.timestamp + DAY);
        for (uint256 i; i < 3; ++i) revealAs(id, m[i]);
        vm.warp(block.timestamp + DAY);
        usdg.setPaused(true);
        ex.distribute(id);
        assertEq(ex.heldTotal(address(usdg)), 3 * GIFT);
        usdg.setPaused(false);
        for (uint256 i; i < 3; ++i) {
            vm.prank(m[i]);
            ex.claimHeld(address(usdg));
        }
        assertEq(usdg.balanceOf(address(ex)), 0);
    }

    function test_stock_token_exchange() public {
        uint40 t = uint40(block.timestamp);
        uint256 amt = 5e16; // 0.05 share
        uint256 id = ex.create(address(stock), amt, t + DAY, t + 2 * DAY, 3, address(0), "Desk");
        address[] memory m = people(3);
        for (uint256 i; i < 3; ++i) {
            fund(stock, m[i], amt);
            bytes32 c = ex.commitOf(id, m[i], secretOf(m[i], id));
            vm.prank(m[i]);
            ex.join(id, c, "", "");
        }
        vm.warp(t + DAY);
        for (uint256 i; i < 3; ++i) revealAs(id, m[i]);
        vm.warp(t + 2 * DAY);
        ex.distribute(id);
        for (uint256 i; i < 3; ++i) assertEq(stock.balanceOf(m[i]), amt);
    }

    function test_creator_has_no_power() public {
        (uint256 id, address[] memory m) = _full(2);
        // The creator (this test contract) cannot leave for others, reveal for others without the secret, or close early.
        vm.expectRevert(abi.encodeWithSelector(SleighExchange.NotMember.selector, id));
        ex.leave(id);
        vm.expectRevert(abi.encodeWithSelector(SleighExchange.TooEarly.selector, id));
        ex.distribute(id);
        m;
    }

    function test_reentrancy_through_token_is_blocked() public {
        // Gift assets are fixed (USDG + official stock tokens), but the lock still guards every entry point.
        ReentrantToken bad = new ReentrantToken();
        SleighExchange ex2 = new SleighExchange(address(bad), bytes32(uint256(1)));
        uint40 t = uint40(block.timestamp);
        uint256 id = ex2.create(address(bad), 1, t + DAY, t + 2 * DAY, 2, address(0), "");
        bad.arm(ex2, id);
        bad.mint(address(this), 10);
        bad.approve(address(ex2), 10);
        vm.expectRevert();
        ex2.join(id, bytes32(uint256(1)), "", "");
    }
}

contract ReentrantToken is MockToken {
    SleighExchange target;
    uint256 targetId;

    constructor() MockToken("R", "R", 18) {}

    function arm(SleighExchange t, uint256 id) external {
        target = t;
        targetId = id;
    }

    function _move(address f, address to, uint256 v) internal override {
        super._move(f, to, v);
        if (address(target) != address(0)) target.leave(targetId);
    }
}
