// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {SleighSetup} from "./SleighBase.t.sol";
import {SleighGifts} from "../src/SleighGifts.sol";
import {SleighBase} from "../src/SleighBase.sol";
import {MockToken, MockFeeToken} from "./mocks/Tokens.sol";

contract SleighGiftsTest is SleighSetup {
    address alice = makeAddr("alice");

    function rows(MockToken t, uint256 n, uint256 amount) internal returns (SleighGifts.Row[] memory r) {
        r = new SleighGifts.Row[](n);
        for (uint256 i; i < n; ++i) {
            r[i] = SleighGifts.Row({token: address(t), to: makeAddr(string(abi.encodePacked("friend", vm.toString(i)))), amount: amount});
        }
    }

    // ---------------------------------------------------------------- send

    function test_send_ten_rows_straight_to_friends() public {
        fund(usdg, alice, 100e6);
        SleighGifts.Row[] memory r = rows(usdg, 10, 10e6);
        vm.prank(alice);
        uint256 g = gasleft();
        uint256 batch = gifts.send(r, "Merry Christmas");
        emit log_named_uint("gas send 10 rows", g - gasleft());
        assertEq(batch, 1);
        for (uint256 i; i < 10; ++i) assertEq(usdg.balanceOf(r[i].to), 10e6);
        assertEq(usdg.balanceOf(address(gifts)), 0);
        assertEq(usdg.balanceOf(alice), 0);
        assertEq(gifts.giftsSent(), 10);
        assertEq(gifts.batches(), 1);
    }

    function test_send_mixed_assets() public {
        fund(usdg, alice, 5e6);
        fund(stock, alice, 1e17);
        SleighGifts.Row[] memory r = new SleighGifts.Row[](3);
        r[0] = SleighGifts.Row(address(usdg), makeAddr("x"), 5e6);
        r[1] = SleighGifts.Row(address(stock), makeAddr("y"), 5e16);
        r[2] = SleighGifts.Row(address(stock), makeAddr("x"), 5e16);
        vm.prank(alice);
        gifts.send(r, "");
        assertEq(stock.balanceOf(makeAddr("x")), 5e16);
    }

    function test_send_all_or_nothing() public {
        fund(usdg, alice, 25e6);
        SleighGifts.Row[] memory r = rows(usdg, 3, 10e6); // needs 30
        vm.prank(alice);
        vm.expectRevert();
        gifts.send(r, "");
        assertEq(usdg.balanceOf(alice), 25e6);
    }

    function test_send_rejects_bad_rows() public {
        fund(usdg, alice, 100e6);
        SleighGifts.Row[] memory r = rows(usdg, 2, 1e6);
        r[1].to = alice;
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(SleighGifts.BadRow.selector, 1));
        gifts.send(r, "");
        r[1].to = address(0);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(SleighGifts.BadRow.selector, 1));
        gifts.send(r, "");
        r[1].to = makeAddr("ok");
        r[1].amount = 0;
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(SleighGifts.BadRow.selector, 1));
        gifts.send(r, "");
        vm.prank(alice);
        vm.expectRevert(SleighGifts.EmptyBatch.selector);
        gifts.send(new SleighGifts.Row[](0), "");
        vm.prank(alice);
        vm.expectRevert(SleighGifts.TooManyRows.selector);
        gifts.send(rows(usdg, 101, 1), "");
        vm.prank(alice);
        vm.expectRevert(SleighGifts.NoteTooLong.selector);
        gifts.send(rows(usdg, 1, 1), string(new bytes(161)));
    }

    function test_send_rejects_lookalike_and_fee_tokens() public {
        MockToken twin = new MockToken("NVIDIA \xe2\x80\xa2 Robinhood Token", "NVDA", 18); // same code, no supply
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(SleighBase.NotGiftAsset.selector, address(twin)));
        gifts.send(rows(twin, 1, 1), "");
        MockFeeToken fee = new MockFeeToken();
        fee.mint(alice, 1e18);
        vm.prank(alice);
        fee.approve(address(gifts), 1e18);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(SleighBase.NotGiftAsset.selector, address(fee)));
        gifts.send(rows(MockToken(address(fee)), 1, 1e17), "");
    }

    function test_fee_on_transfer_caught_even_if_listed() public {
        // A gift asset that starts taking a fee on transfer is refused by the exact-amount check.
        MockFeeToken fee = new MockFeeToken();
        SleighGifts g2 = new SleighGifts(address(fee), bytes32(uint256(1)));
        fee.mint(alice, 1e18);
        vm.prank(alice);
        fee.approve(address(g2), 1e18);
        SleighGifts.Row[] memory r = new SleighGifts.Row[](1);
        r[0] = SleighGifts.Row(address(fee), makeAddr("x"), 1e17);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(SleighBase.AmountMismatch.selector, 1e17, 1e17 - 1e15));
        g2.send(r, "");
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(SleighBase.AmountMismatch.selector, 1e17, 1e17 - 1e15));
        g2.link(address(fee), 1e17, makeAddr("k"), uint64(block.timestamp + 1 days));
    }

    function test_paused_asset_send_reverts_cleanly() public {
        fund(usdg, alice, 10e6);
        usdg.setPaused(true);
        vm.prank(alice);
        vm.expectRevert();
        gifts.send(rows(usdg, 1, 1e6), "");
    }

    // ---------------------------------------------------------------- links

    function _link(uint256 amount) internal returns (address key, uint256 pk) {
        (key, pk) = makeAddrAndKey(string(abi.encodePacked("key", vm.toString(amount))));
        fund(usdg, alice, amount);
        vm.prank(alice);
        gifts.link(address(usdg), amount, key, uint64(block.timestamp + 7 days));
    }

    function test_link_claim_pays_the_signed_address_once() public {
        (address key, uint256 pk) = _link(20e6);
        assertEq(usdg.balanceOf(address(gifts)), 20e6);
        address bob = makeAddr("bob");
        bytes memory sig = sign(pk, gifts.claimDigest(key, bob));
        // A relayer may submit it, but only bob can be paid.
        vm.prank(makeAddr("relayer"));
        gifts.claim(key, bob, sig);
        assertEq(usdg.balanceOf(bob), 20e6);
        assertEq(gifts.openLinkTotal(address(usdg)), 0);
        assertEq(gifts.linksCreated(), 1);
        assertEq(gifts.linksClaimed(), 1);
        vm.expectRevert(abi.encodeWithSelector(SleighGifts.LinkNotOpen.selector, key));
        gifts.claim(key, bob, sig); // double claim
    }

    function test_copied_claim_cannot_redirect() public {
        (address key, uint256 pk) = _link(20e6);
        bytes memory sig = sign(pk, gifts.claimDigest(key, makeAddr("bob")));
        vm.expectRevert(SleighBase.BadSignature.selector);
        gifts.claim(key, makeAddr("mallory"), sig);
        // wrong key
        (, uint256 otherPk) = makeAddrAndKey("other");
        bytes memory bad = sign(otherPk, gifts.claimDigest(key, makeAddr("bob")));
        vm.expectRevert(SleighBase.BadSignature.selector);
        gifts.claim(key, makeAddr("bob"), bad);
        // malformed
        vm.expectRevert(SleighBase.BadSignature.selector);
        gifts.claim(key, makeAddr("bob"), hex"1234");
    }

    function test_high_s_signature_rejected() public {
        (address key, uint256 pk) = _link(3e6);
        address bob = makeAddr("bob");
        (uint8 v, bytes32 r, bytes32 s) =
            vm.sign(pk, keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", gifts.claimDigest(key, bob))));
        uint256 n = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141;
        bytes memory flipped = abi.encodePacked(r, bytes32(n - uint256(s)), v == 27 ? uint8(28) : uint8(27));
        vm.expectRevert(SleighBase.BadSignature.selector);
        gifts.claim(key, bob, flipped);
    }

    function test_expired_link_only_back_to_sender() public {
        (address key, uint256 pk) = _link(20e6);
        address bob = makeAddr("bob");
        bytes memory sig = sign(pk, gifts.claimDigest(key, bob));
        vm.expectRevert(abi.encodeWithSelector(SleighGifts.LinkNotExpired.selector, key));
        gifts.reclaim(key);
        vm.warp(block.timestamp + 7 days);
        vm.expectRevert(abi.encodeWithSelector(SleighGifts.LinkExpired.selector, key));
        gifts.claim(key, bob, sig);
        vm.prank(makeAddr("anyone"));
        gifts.reclaim(key);
        assertEq(usdg.balanceOf(alice), 20e6);
        assertEq(gifts.linksReclaimed(), 1);
        vm.expectRevert(abi.encodeWithSelector(SleighGifts.LinkNotOpen.selector, key));
        gifts.reclaim(key);
    }

    function test_key_cannot_be_reused() public {
        (address key,) = _link(5e6);
        fund(usdg, alice, 5e6);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(SleighGifts.KeyUsed.selector, key));
        gifts.link(address(usdg), 5e6, key, uint64(block.timestamp + 1 days));
    }

    function test_link_expiry_bounds() public {
        fund(usdg, alice, 5e6);
        vm.startPrank(alice);
        vm.expectRevert(SleighGifts.BadExpiry.selector);
        gifts.link(address(usdg), 1e6, makeAddr("k1"), uint64(block.timestamp + 30 minutes));
        vm.expectRevert(SleighGifts.BadExpiry.selector);
        gifts.link(address(usdg), 1e6, makeAddr("k1"), uint64(block.timestamp + 91 days));
        vm.stopPrank();
    }

    function test_link_many() public {
        fund(usdg, alice, 50e6);
        address[] memory keys = new address[](5);
        uint256[] memory pks = new uint256[](5);
        for (uint256 i; i < 5; ++i) (keys[i], pks[i]) = makeAddrAndKey(string(abi.encodePacked("many", vm.toString(i))));
        vm.prank(alice);
        gifts.linkMany(address(usdg), 10e6, keys, uint64(block.timestamp + 2 days));
        assertEq(usdg.balanceOf(address(gifts)), 50e6);
        address bob = makeAddr("bob");
        gifts.claim(keys[3], bob, sign(pks[3], gifts.claimDigest(keys[3], bob)));
        assertEq(usdg.balanceOf(bob), 10e6);
        // a key repeated inside one call is refused, and so is an empty call
        address[] memory twice = new address[](2);
        twice[0] = makeAddr("fresh");
        twice[1] = twice[0];
        fund(usdg, alice, 20e6);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(SleighGifts.KeyUsed.selector, twice[0]));
        gifts.linkMany(address(usdg), 10e6, twice, uint64(block.timestamp + 2 days));
        vm.prank(alice);
        vm.expectRevert(SleighGifts.EmptyBatch.selector);
        gifts.linkMany(address(usdg), 10e6, new address[](0), uint64(block.timestamp + 2 days));
    }

    function test_claim_to_blocked_address_reverts_and_link_stays_open() public {
        (address key, uint256 pk) = _link(4e6);
        address bob = makeAddr("bob");
        usdg.setBlocked(bob, true);
        bytes memory sig = sign(pk, gifts.claimDigest(key, bob));
        vm.expectRevert();
        gifts.claim(key, bob, sig);
        (,, SleighGifts.LinkState st,,) = gifts.links(key);
        assertEq(uint8(st), uint8(SleighGifts.LinkState.Open));
        address carol = makeAddr("carol");
        gifts.claim(key, carol, sign(pk, gifts.claimDigest(key, carol)));
        assertEq(usdg.balanceOf(carol), 4e6);
    }
}
