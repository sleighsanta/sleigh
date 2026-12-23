// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {SleighSetup} from "./SleighBase.t.sol";
import {SleighGifts} from "../src/SleighGifts.sol";

contract SleighFuzzTest is SleighSetup {
    /// Any group size 2..40, any subset of silent members, any secrets: revealed members form one loop with no fixed point,
    /// each revealed member receives exactly one gift, everyone ends with exactly their deposit's worth, the contract ends empty.
    function testFuzz_loop_is_a_derangement(uint8 size, uint64 silentMask, bytes32 salt) public {
        uint256 n = bound(size, 2, 40);
        uint256 id = newExchange(7e6, uint8(n));
        address[] memory m = new address[](n);
        for (uint256 i; i < n; ++i) {
            m[i] = address(uint160(uint256(keccak256(abi.encode(salt, i)))) | 1);
            vm.assume(m[i].code.length == 0);
            fund(usdg, m[i], 7e6);
            bytes32 c = ex.commitOf(id, m[i], keccak256(abi.encode(salt, m[i])));
            vm.prank(m[i]);
            ex.join(id, c, "", "");
        }
        vm.warp(block.timestamp + DAY);
        uint256 revealed;
        for (uint256 i; i < n; ++i) {
            if ((silentMask >> i) & 1 == 0) {
                ex.reveal(id, m[i], keccak256(abi.encode(salt, m[i])));
                revealed++;
            }
        }
        vm.warp(block.timestamp + DAY);
        ex.distribute(id);
        if (revealed >= 2) {
            address[] memory loop = ex.loopOf(id);
            assertEq(loop.length, revealed);
            for (uint256 i; i < loop.length; ++i) {
                assertTrue(loop[i] != loop[(i + 1) % loop.length], "fixed point");
                for (uint256 j = i + 1; j < loop.length; ++j) assertTrue(loop[i] != loop[j], "repeated member");
            }
        }
        for (uint256 i; i < n; ++i) assertEq(usdg.balanceOf(m[i]), 7e6);
        assertEq(usdg.balanceOf(address(ex)), 0);
    }

    /// Each member's receiver lands on every other member about equally often (n = 4, many seeds).
    function test_receiver_spread_is_even() public {
        uint256 n = 4;
        uint256[4] memory hits;
        address[] memory m = people(n);
        for (uint256 round; round < 240; ++round) {
            uint256 id = newExchange(1e6, uint8(n));
            for (uint256 i; i < n; ++i) {
                fund(usdg, m[i], 1e6);
                bytes32 c = ex.commitOf(id, m[i], keccak256(abi.encode(round, i)));
                vm.prank(m[i]);
                ex.join(id, c, "", "");
            }
            vm.warp(block.timestamp + DAY);
            for (uint256 i; i < n; ++i) ex.reveal(id, m[i], keccak256(abi.encode(round, i)));
            address[] memory loop = ex.loopOf(id);
            for (uint256 k; k < n; ++k) {
                if (loop[k] == m[0]) {
                    address r = loop[(k + 1) % n];
                    for (uint256 j; j < n; ++j) if (r == m[j]) hits[j]++;
                }
            }
            vm.warp(block.timestamp + DAY);
            ex.distribute(id);
        }
        assertEq(hits[0], 0);
        for (uint256 j = 1; j < n; ++j) {
            assertGt(hits[j], 50); // expected 80 each
            assertLt(hits[j], 110);
        }
    }

    function testFuzz_send_amounts(uint96 a, uint96 b, uint96 c) public {
        a = uint96(bound(a, 1, 1e30));
        b = uint96(bound(b, 1, 1e30));
        c = uint96(bound(c, 1, 1e30));
        address alice = makeAddr("alice");
        fund(usdg, alice, uint256(a) + b + c);
        SleighGifts.Row[] memory r = new SleighGifts.Row[](3);
        r[0] = SleighGifts.Row(address(usdg), makeAddr("x"), a);
        r[1] = SleighGifts.Row(address(usdg), makeAddr("y"), b);
        r[2] = SleighGifts.Row(address(usdg), makeAddr("x"), c);
        vm.prank(alice);
        gifts.send(r, "");
        assertEq(usdg.balanceOf(makeAddr("x")), uint256(a) + c);
        assertEq(usdg.balanceOf(makeAddr("y")), b);
        assertEq(usdg.balanceOf(address(gifts)), 0);
    }

    function testFuzz_claim_signature_binds_receiver(uint256 pkSeed, address to, address other) public {
        uint256 pk = bound(pkSeed, 1, 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364140);
        vm.assume(to != address(0) && to != address(gifts) && other != to && other != address(0) && other != address(gifts));
        address key = vm.addr(pk);
        address alice = makeAddr("alice");
        fund(usdg, alice, 1e6);
        vm.prank(alice);
        gifts.link(address(usdg), 1e6, key, uint64(block.timestamp + 1 days));
        bytes memory sig = sign(pk, gifts.claimDigest(key, to));
        vm.expectRevert();
        gifts.claim(key, other, sig);
        gifts.claim(key, to, sig);
        assertEq(usdg.balanceOf(to), 1e6);
    }
}
