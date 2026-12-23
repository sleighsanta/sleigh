// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {SleighGifts} from "../src/SleighGifts.sol";
import {SleighExchange} from "../src/SleighExchange.sol";
import {MockToken} from "./mocks/Tokens.sol";

/// Random sequences of every public action by a small cast of users.
contract SleighHandler is Test {
    SleighGifts public gifts;
    SleighExchange public ex;
    MockToken public usdg;
    address[] public users;
    uint256[] public keys;
    uint256 public delivered;

    constructor(SleighGifts g, SleighExchange e, MockToken u) {
        gifts = g;
        ex = e;
        usdg = u;
        for (uint256 i; i < 6; ++i) {
            address a = makeAddr(string(abi.encodePacked("user", vm.toString(i))));
            users.push(a);
            u.mint(a, 1e12);
            vm.startPrank(a);
            u.approve(address(g), type(uint256).max);
            u.approve(address(e), type(uint256).max);
            vm.stopPrank();
        }
    }

    function _user(uint256 s) internal view returns (address) {
        return users[s % users.length];
    }

    function create(uint256 amt, uint8 max) external {
        amt = bound(amt, 1, 1e8);
        ex.create(address(usdg), amt, uint40(block.timestamp + 1 days), uint40(block.timestamp + 2 days), uint8(bound(max, 2, 6)), address(0), "");
    }

    function join(uint256 who, uint256 idSeed) external {
        uint256 n = ex.exchangeCount();
        if (n == 0) return;
        uint256 id = bound(idSeed, 1, n);
        address u = _user(who);
        bytes32 c = ex.commitOf(id, u, keccak256(abi.encode(u, id)));
        vm.prank(u);
        try ex.join(id, c, "", "") {} catch {}
    }

    function leave(uint256 who, uint256 idSeed) external {
        uint256 n = ex.exchangeCount();
        if (n == 0) return;
        vm.prank(_user(who));
        try ex.leave(bound(idSeed, 1, n)) {} catch {}
    }

    function reveal(uint256 who, uint256 idSeed) external {
        uint256 n = ex.exchangeCount();
        if (n == 0) return;
        uint256 id = bound(idSeed, 1, n);
        address u = _user(who);
        try ex.reveal(id, u, keccak256(abi.encode(u, id))) {} catch {}
    }

    function distribute(uint256 idSeed) external {
        uint256 n = ex.exchangeCount();
        if (n == 0) return;
        try ex.distribute(bound(idSeed, 1, n)) {
            delivered++;
        } catch {}
    }

    function block_(uint256 who, bool on) external {
        usdg.setBlocked(_user(who), on);
    }

    function claimHeld(uint256 who) external {
        vm.prank(_user(who));
        try ex.claimHeld(address(usdg)) {} catch {}
    }

    function link(uint256 who, uint256 amt) external {
        uint256 pk = keys.length + 1000;
        address u = _user(who);
        vm.prank(u);
        try gifts.link(address(usdg), bound(amt, 1, 1e8), vm.addr(pk), uint64(block.timestamp + 2 hours)) {
            keys.push(pk);
        } catch {}
    }

    function claim(uint256 k, uint256 to) external {
        if (keys.length == 0) return;
        uint256 pk = keys[k % keys.length];
        address key = vm.addr(pk);
        address dest = _user(to);
        (uint8 v, bytes32 r, bytes32 s) =
            vm.sign(pk, keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", gifts.claimDigest(key, dest))));
        try gifts.claim(key, dest, abi.encodePacked(r, s, v)) {} catch {}
    }

    function reclaim(uint256 k) external {
        if (keys.length == 0) return;
        try gifts.reclaim(vm.addr(keys[k % keys.length])) {} catch {}
    }

    function warp(uint256 s) external {
        vm.warp(block.timestamp + bound(s, 1 minutes, 1 days));
    }
}

contract SleighInvariantTest is Test {
    SleighHandler h;
    SleighGifts gifts;
    SleighExchange ex;
    MockToken usdg;
    uint256 supply;

    function setUp() public {
        vm.warp(1_797_900_000);
        usdg = new MockToken("Global Dollar", "USDG", 6);
        gifts = new SleighGifts(address(usdg), bytes32(uint256(1)));
        ex = new SleighExchange(address(usdg), bytes32(uint256(1)));
        h = new SleighHandler(gifts, ex, usdg);
        supply = usdg.totalSupply();
        targetContract(address(h));
    }

    /// The exchange holds exactly the deposits of open exchanges plus deliveries kept for blocked receivers.
    function invariant_exchange_balance_matches_obligations() public view {
        assertEq(usdg.balanceOf(address(ex)), ex.lockedTotal(address(usdg)) + ex.heldTotal(address(usdg)));
    }

    /// The gifts contract holds exactly the open links; send() never leaves anything behind.
    function invariant_gifts_balance_matches_open_links() public view {
        assertEq(usdg.balanceOf(address(gifts)), gifts.openLinkTotal(address(usdg)));
    }

    /// Nothing is created or lost: the users plus the two contracts hold the whole supply.
    function invariant_no_value_created_or_lost() public view {
        uint256 sum = usdg.balanceOf(address(ex)) + usdg.balanceOf(address(gifts));
        for (uint256 i; i < 6; ++i) sum += usdg.balanceOf(h.users(i));
        assertEq(sum, supply);
    }
}
