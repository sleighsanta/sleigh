// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {SleighSetup} from "./SleighBase.t.sol";

/// The same vector as src/lib/sleigh.test.ts: the browser's re-run and the contract must agree on every step.
contract SleighVectorsTest is SleighSetup {
    function test_vector_matches_browser_rerun() public {
        for (uint256 i; i < 6; ++i) newExchange(1e6, 8);
        uint256 id = newExchange(1e6, 8);
        assertEq(id, 7);
        address[5] memory m;
        bytes32[5] memory s;
        for (uint256 i; i < 5; ++i) {
            m[i] = address(uint160(0xa1 + i));
            s[i] = keccak256(abi.encodePacked("s", vm.toString(i + 1)));
            fund(usdg, m[i], 1e6);
            bytes32 c = ex.commitOf(id, m[i], s[i]);
            vm.prank(m[i]);
            ex.join(id, c, "", "");
        }
        vm.warp(block.timestamp + DAY);
        for (uint256 i; i < 5; ++i) if (i != 1) ex.reveal(id, m[i], s[i]);
        assertEq(ex.getExchange(id).mix, 0x440140ed7ed2024312f5ccf8997f50cde84c025ea692940e4a42587497d76ac3);
        assertEq(ex.seedOf(id), 0xefbbce434175e9c5d5cdf4072d764f64629d5dedba566471ac681e8f617a8593);
        address[] memory loop = ex.loopOf(id);
        assertEq(loop.length, 4);
        assertEq(loop[0], address(0xa3));
        assertEq(loop[1], address(0xa5));
        assertEq(loop[2], address(0xa4));
        assertEq(loop[3], address(0xa1));
    }

    function test_vector_digests_match_browser() public view {
        // claimDigest/inviteDigest use the same layout as src/lib/sleigh.ts (tag, chainid, contract, key-or-id, address).
        assertEq(
            gifts.claimDigest(address(0xa1), address(0xb2)),
            keccak256(abi.encode(keccak256("SLEIGH claim v1"), block.chainid, address(gifts), address(0xa1), address(0xb2)))
        );
        assertEq(
            ex.inviteDigest(3, address(0xb2)),
            keccak256(abi.encode(keccak256("SLEIGH invite v1"), block.chainid, address(ex), uint256(3), address(0xb2)))
        );
    }
}
