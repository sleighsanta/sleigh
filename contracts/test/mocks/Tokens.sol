// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// Plain ERC-20 used as USDG and as the "official stock token" code in unit tests (its code hash is passed at deploy).
contract MockToken {
    string public name;
    string public symbol;
    uint8 public immutable decimals;
    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    mapping(address => bool) public blocked;
    bool public paused;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    constructor(string memory n, string memory s, uint8 d) {
        name = n;
        symbol = s;
        decimals = d;
    }

    function mint(address to, uint256 v) external {
        totalSupply += v;
        balanceOf[to] += v;
        emit Transfer(address(0), to, v);
    }

    function setBlocked(address a, bool b) external {
        blocked[a] = b;
    }

    function setPaused(bool p) external {
        paused = p;
    }

    function approve(address s, uint256 v) external returns (bool) {
        allowance[msg.sender][s] = v;
        emit Approval(msg.sender, s, v);
        return true;
    }

    function transfer(address to, uint256 v) external virtual returns (bool) {
        _move(msg.sender, to, v);
        return true;
    }

    function transferFrom(address f, address to, uint256 v) external returns (bool) {
        uint256 a = allowance[f][msg.sender];
        if (a != type(uint256).max) {
            require(a >= v, "allowance");
            allowance[f][msg.sender] = a - v;
        }
        _move(f, to, v);
        return true;
    }

    function _move(address f, address to, uint256 v) internal virtual {
        require(!paused, "paused");
        require(!blocked[f] && !blocked[to], "blocked");
        require(balanceOf[f] >= v, "balance");
        balanceOf[f] -= v;
        balanceOf[to] += v;
        emit Transfer(f, to, v);
    }
}

/// Takes 1% on every transfer.
contract MockFeeToken is MockToken {
    constructor() MockToken("Fee", "FEE", 18) {}

    function _move(address f, address to, uint256 v) internal override {
        require(balanceOf[f] >= v, "balance");
        uint256 fee = v / 100;
        balanceOf[f] -= v;
        balanceOf[to] += v - fee;
        totalSupply -= fee;
        emit Transfer(f, to, v - fee);
    }
}

/// Returns false instead of reverting when it fails, and nothing on success (two old token styles mixed).
contract MockFalseToken is MockToken {
    constructor() MockToken("False", "FLS", 18) {}

    function transfer(address to, uint256 v) external override returns (bool) {
        if (paused || blocked[to] || balanceOf[msg.sender] < v) return false;
        balanceOf[msg.sender] -= v;
        balanceOf[to] += v;
        return true;
    }
}
