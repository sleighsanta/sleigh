// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {SleighGifts} from "../src/SleighGifts.sol";
import {SleighExchange} from "../src/SleighExchange.sol";

interface IERC20 {
    function balanceOf(address) external view returns (uint256);
    function approve(address, uint256) external returns (bool);
    function transfer(address, uint256) external returns (bool);
}

/// Fork of Robinhood Chain mainnet (4663) with the REAL USDG and official stock tokens, addresses read on 22 Dec 2026.
/// Balances come from real holders (the deepest USDG pools), moved with vm.prank, never minted.
/// Run: node scripts/rpc-relay.mjs 7381 & forge test --fork-url http://127.0.0.1:7381 --match-contract Fork -vv
contract SleighForkTest is Test {
    address constant USDG = 0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168;
    bytes32 constant STOCK_PROXY_CODEHASH = 0x6c1fdd40002dcb440c7fff6a84171404d279ccb057803b65826f7546acd65630;
    address constant NVDA = 0xd0601CE157Db5bdC3162BbaC2a2C8aF5320D9EEC;
    address constant TSLA = 0x322F0929c4625eD5bAd873c95208D54E1c003b2d;
    address constant SPCX = 0x4a0E65A3EcceC6dBe60AE065F2e7bb85Fae35eEa;
    // Look-alikes seen on chain: a token calling itself USDG, and a meme token named after a stock.
    address constant FAKE_USDG = 0xF8721eCee2d607865242B357501A8c67a9aADbA9;
    address constant REALSTONK = 0x237c79C93c3EB8C61a2a2a7465a851B0381b8ba3;
    // Holders used as the source of balances (Uniswap v3 pools: NVDA/USDG 0.05 % and WETH/USDG 0.01 %).
    address constant NVDA_POOL = 0xd4EB21209C4D6093f80B5b84f5C45cc093EA14a3;
    address constant WETH_USDG_POOL = 0x52e65B17fB6E5BA00Ed806f37Afcd2DaA50271Ca;

    SleighGifts gifts;
    SleighExchange ex;

    function setUp() public {
        if (block.chainid != 4663) return;
        gifts = new SleighGifts(USDG, STOCK_PROXY_CODEHASH);
        ex = new SleighExchange(USDG, STOCK_PROXY_CODEHASH);
    }

    function _give(address token, address from, address to, uint256 amount) internal {
        vm.prank(from);
        IERC20(token).transfer(to, amount);
        vm.startPrank(to);
        IERC20(token).approve(address(gifts), type(uint256).max);
        IERC20(token).approve(address(ex), type(uint256).max);
        vm.stopPrank();
    }

    function test_fork_asset_rule_on_real_tokens() public view {
        if (block.chainid != 4663) return;
        assertTrue(ex.isGiftAsset(USDG));
        assertTrue(ex.isGiftAsset(NVDA));
        assertTrue(ex.isGiftAsset(TSLA));
        assertTrue(ex.isGiftAsset(SPCX));
        assertFalse(ex.isGiftAsset(FAKE_USDG));
        assertFalse(ex.isGiftAsset(REALSTONK));
        assertFalse(ex.isGiftAsset(NVDA_POOL));
    }

    function test_fork_send_ten_rows_usdg() public {
        if (block.chainid != 4663) return;
        address alice = makeAddr("alice");
        _give(USDG, WETH_USDG_POOL, alice, 100e6);
        SleighGifts.Row[] memory r = new SleighGifts.Row[](10);
        for (uint256 i; i < 10; ++i) {
            r[i] = SleighGifts.Row(USDG, makeAddr(string(abi.encodePacked("friend", vm.toString(i)))), 10e6);
        }
        vm.prank(alice);
        uint256 g = gasleft();
        gifts.send(r, "Merry Christmas");
        emit log_named_uint("gas send 10 rows (USDG, fresh receivers)", g - gasleft());
        for (uint256 i; i < 10; ++i) assertEq(IERC20(USDG).balanceOf(r[i].to), 10e6);
    }

    function test_fork_send_stock_and_link() public {
        if (block.chainid != 4663) return;
        address alice = makeAddr("alice");
        _give(NVDA, NVDA_POOL, alice, 1e17);
        SleighGifts.Row[] memory r = new SleighGifts.Row[](2);
        r[0] = SleighGifts.Row(NVDA, makeAddr("x"), 2e16);
        r[1] = SleighGifts.Row(NVDA, makeAddr("y"), 3e16);
        vm.prank(alice);
        gifts.send(r, "");
        assertEq(IERC20(NVDA).balanceOf(makeAddr("y")), 3e16);

        (address key, uint256 pk) = makeAddrAndKey("claim-key");
        vm.prank(alice);
        uint256 g = gasleft();
        gifts.link(NVDA, 5e16, key, uint64(block.timestamp + 7 days));
        emit log_named_uint("gas link (NVDA)", g - gasleft());
        address bob = makeAddr("bob");
        (uint8 v, bytes32 rr, bytes32 s) =
            vm.sign(pk, keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", gifts.claimDigest(key, bob))));
        g = gasleft();
        gifts.claim(key, bob, abi.encodePacked(rr, s, v));
        emit log_named_uint("gas claim (NVDA)", g - gasleft());
        assertEq(IERC20(NVDA).balanceOf(bob), 5e16);
        assertEq(IERC20(NVDA).balanceOf(address(gifts)), 0);
    }

    function test_fork_christmas_exchange_eight_members_usdg() public {
        if (block.chainid != 4663) return;
        // Deadlines as the site proposes for this season: joins close 24 Dec 18:00 UTC, delivery 25 Dec 00:00 UTC.
        uint40 deliver = 1_798_156_800;
        uint40 joinBy = deliver - 6 hours;
        if (block.timestamp + 10 minutes > joinBy) {
            joinBy = uint40(block.timestamp + 1 days);
            deliver = joinBy + 6 hours;
        }
        uint256 g = gasleft();
        uint256 id = ex.create(USDG, 15e6, joinBy, deliver, 8, address(0), "Christmas 2026");
        emit log_named_uint("gas create", g - gasleft());
        address[] memory m = new address[](8);
        for (uint256 i; i < 8; ++i) {
            m[i] = makeAddr(string(abi.encodePacked("elf", vm.toString(i))));
            _give(USDG, WETH_USDG_POOL, m[i], 15e6);
            bytes32 c = ex.commitOf(id, m[i], keccak256(abi.encode("s", i)));
            vm.prank(m[i]);
            g = gasleft();
            ex.join(id, c, "", "Happy holidays");
            if (i == 1) emit log_named_uint("gas join (second member)", g - gasleft());
        }
        vm.warp(joinBy);
        for (uint256 i; i < 8; ++i) {
            g = gasleft();
            ex.reveal(id, m[i], keccak256(abi.encode("s", i)));
            if (i == 1) emit log_named_uint("gas reveal", g - gasleft());
        }
        vm.warp(deliver);
        g = gasleft();
        ex.distribute(id);
        emit log_named_uint("gas distribute (8 members, USDG)", g - gasleft());
        for (uint256 i; i < 8; ++i) assertEq(IERC20(USDG).balanceOf(m[i]), 15e6);
        assertEq(IERC20(USDG).balanceOf(address(ex)), 0);
    }

    function test_fork_stock_exchange_with_silent_member() public {
        if (block.chainid != 4663) return;
        uint40 t = uint40(block.timestamp);
        uint256 id = ex.create(NVDA, 1e16, t + 1 days, t + 2 days, 3, address(0), "");
        address[] memory m = new address[](3);
        for (uint256 i; i < 3; ++i) {
            m[i] = makeAddr(string(abi.encodePacked("desk", vm.toString(i))));
            _give(NVDA, NVDA_POOL, m[i], 1e16);
            bytes32 c = ex.commitOf(id, m[i], bytes32(i + 1));
            vm.prank(m[i]);
            ex.join(id, c, "", "");
        }
        vm.warp(t + 1 days);
        ex.reveal(id, m[0], bytes32(uint256(1)));
        ex.reveal(id, m[1], bytes32(uint256(2)));
        vm.warp(t + 2 days);
        ex.distribute(id);
        for (uint256 i; i < 3; ++i) assertEq(IERC20(NVDA).balanceOf(m[i]), 1e16);
    }

    function test_fork_deploy_gas() public {
        if (block.chainid != 4663) return;
        uint256 g = gasleft();
        new SleighGifts(USDG, STOCK_PROXY_CODEHASH);
        emit log_named_uint("gas deploy SleighGifts", g - gasleft());
        g = gasleft();
        new SleighExchange(USDG, STOCK_PROXY_CODEHASH);
        emit log_named_uint("gas deploy SleighExchange", g - gasleft());
    }
}
