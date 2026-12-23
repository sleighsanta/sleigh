// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {SleighGifts} from "../src/SleighGifts.sol";
import {SleighExchange} from "../src/SleighExchange.sol";
import {MockToken} from "./mocks/Tokens.sol";

/// Shared setup: a USDG stand-in, one "official stock" token whose code hash is the one passed at deploy, and helpers.
abstract contract SleighSetup is Test {
    SleighGifts gifts;
    SleighExchange ex;
    MockToken usdg;
    MockToken stock;

    uint40 constant DAY = 1 days;

    function setUp() public virtual {
        vm.warp(1_797_900_000); // 22 Dec 2026, close to the real chain clock
        usdg = new MockToken("Global Dollar", "USDG", 6);
        stock = new MockToken("NVIDIA \xe2\x80\xa2 Robinhood Token", "NVDA", 18);
        stock.mint(address(0xdead), 1); // official tokens always have supply
        gifts = new SleighGifts(address(usdg), address(stock).codehash);
        ex = new SleighExchange(address(usdg), address(stock).codehash);
    }

    function fund(MockToken t, address who, uint256 v) internal {
        t.mint(who, v);
        vm.startPrank(who);
        t.approve(address(gifts), type(uint256).max);
        t.approve(address(ex), type(uint256).max);
        vm.stopPrank();
    }

    function secretOf(address who, uint256 id) internal pure returns (bytes32) {
        return keccak256(abi.encode("secret", who, id));
    }

    function sign(uint256 pk, bytes32 digest) internal pure returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) =
            vm.sign(pk, keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", digest)));
        return abi.encodePacked(r, s, v);
    }

    function newExchange(uint256 amount, uint8 maxMembers) internal returns (uint256 id) {
        id = ex.create(
            address(usdg), amount, uint40(block.timestamp + DAY), uint40(block.timestamp + 2 * DAY), maxMembers, address(0), "Office party"
        );
    }

    function joinAs(uint256 id, address who) internal {
        bytes32 c = ex.commitOf(id, who, secretOf(who, id));
        vm.prank(who);
        ex.join(id, c, "", "");
    }

    function revealAs(uint256 id, address who) internal {
        ex.reveal(id, who, secretOf(who, id));
    }

    function people(uint256 n) internal returns (address[] memory a) {
        a = new address[](n);
        for (uint256 i; i < n; ++i) {
            a[i] = makeAddr(string(abi.encodePacked("member", vm.toString(i))));
        }
    }
}
