// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @title SleighBase
/// @notice Shared rules of the two SLEIGH contracts: which tokens may be sent as gifts, strict and soft token transfers,
///         signature recovery and a reentrancy lock. There is no owner, no fee and no upgrade path.
/// @dev Gift assets are USDG and official Robinhood stock tokens. A stock token is recognised by what it is, never by its
///      ticker: its runtime code must hash to the issuer's beacon-proxy code hash (the beacon address is an immutable inside
///      that code, so the hash pins the beacon too) and its total supply must be above zero (only the issuer's minter role
///      can mint; a look-alike proxy initialised by someone else has supply 0 forever). Both values are fixed at deploy.
abstract contract SleighBase {
    /// @notice The USDG token accepted as a gift asset.
    address public immutable usdg;
    /// @notice Code hash every official stock token proxy carries (0x6c1fdd40… on Robinhood Chain 4663).
    bytes32 public immutable stockProxyCodehash;

    uint256 private _lock = 1;

    error NotGiftAsset(address token);
    error TransferFailed(address token);
    error AmountMismatch(uint256 expected, uint256 received);
    error Reentrancy();
    error BadSignature();

    constructor(address usdg_, bytes32 stockProxyCodehash_) {
        require(usdg_.code.length > 0 && stockProxyCodehash_ != bytes32(0), "config");
        usdg = usdg_;
        stockProxyCodehash = stockProxyCodehash_;
    }

    modifier nonReentrant() {
        if (_lock != 1) revert Reentrancy();
        _lock = 2;
        _;
        _lock = 1;
    }

    /// @notice True for USDG and for official stock tokens (code hash + supply rule above).
    function isGiftAsset(address token) public view returns (bool) {
        if (token == usdg) return true;
        if (token == address(0) || token.codehash != stockProxyCodehash) return false;
        (bool ok, bytes memory ret) = token.staticcall(abi.encodeWithSelector(0x18160ddd)); // totalSupply()
        return ok && ret.length >= 32 && abi.decode(ret, (uint256)) > 0;
    }

    function _requireGiftAsset(address token) internal view {
        if (!isGiftAsset(token)) revert NotGiftAsset(token);
    }

    function _balance(address token, address who) internal view returns (uint256) {
        (bool ok, bytes memory ret) = token.staticcall(abi.encodeWithSelector(0x70a08231, who)); // balanceOf(address)
        if (!ok || ret.length < 32) revert TransferFailed(token);
        return abi.decode(ret, (uint256));
    }

    /// @dev transferFrom that must move exactly `amount` into `to` (fee-on-transfer or rebasing on the way = revert).
    function _pullExact(address token, address from, address to, uint256 amount) internal {
        uint256 before = _balance(token, to);
        (bool ok, bytes memory ret) = token.call(abi.encodeWithSelector(0x23b872dd, from, to, amount));
        if (!ok || (ret.length != 0 && (ret.length < 32 || !abi.decode(ret, (bool))))) revert TransferFailed(token);
        uint256 received = _balance(token, to) - before;
        if (received != amount) revert AmountMismatch(amount, received);
    }

    /// @dev transfer out of this contract that reverts on failure.
    function _pushStrict(address token, address to, uint256 amount) internal {
        if (!_pushSoft(token, to, amount)) revert TransferFailed(token);
    }

    /// @dev transfer out of this contract that reports failure instead of reverting (a paused token or a blocked receiver
    ///      must not stop everyone else's delivery). Gas is capped so a token cannot eat the whole transaction.
    function _pushSoft(address token, address to, uint256 amount) internal returns (bool) {
        (bool ok, bytes memory ret) =
            token.call{gas: 300_000}(abi.encodeWithSelector(0xa9059cbb, to, amount));
        return ok && (ret.length == 0 ? token.code.length > 0 : (ret.length >= 32 && abi.decode(ret, (bool))));
    }

    /// @dev Recovers the signer of an EIP-191 personal message over a 32-byte digest. Rejects malleable (high-s) signatures.
    function _recover(bytes32 digest, bytes calldata sig) internal pure returns (address signer) {
        if (sig.length != 65) revert BadSignature();
        bytes32 r = bytes32(sig[0:32]);
        bytes32 s = bytes32(sig[32:64]);
        uint8 v = uint8(sig[64]);
        if (v < 27) v += 27;
        if (uint256(s) > 0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0 || (v != 27 && v != 28)) {
            revert BadSignature();
        }
        signer = ecrecover(keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", digest)), v, r, s);
        if (signer == address(0)) revert BadSignature();
    }
}
