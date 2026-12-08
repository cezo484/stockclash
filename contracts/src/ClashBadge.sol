// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

/// @title ClashBadge
/// @notice Soulbound (non-transferable) ERC-721 badges for StockClash.
/// Kind 1 = battle winner badge, kind 2 = season champion badge.
/// Metadata is fully on-chain (base64 JSON) so badges render without any
/// off-chain server. Only the StockClash contract (minter) can mint.
contract ClashBadge is ERC721, Ownable {
    using Strings for uint256;

    uint8 public constant KIND_WINNER = 1;
    uint8 public constant KIND_CHAMPION = 2;

    address public minter;
    uint256 public nextTokenId = 1;

    struct BadgeData {
        uint8 kind;
        uint256 battleId; // 0 for champion badges
        uint256 seasonId;
        bytes32 stockA;
        bytes32 stockB;
        uint8 side; // 1 = stockA won, 2 = stockB won, 0 = champion badge
    }

    mapping(uint256 => BadgeData) public badges;

    event BadgeMinted(uint256 indexed tokenId, address indexed to, uint8 kind, uint256 battleId, uint256 seasonId);
    event MinterSet(address indexed minter);

    error NotMinter();
    error Soulbound();
    error InvalidKind();

    modifier onlyMinter() {
        if (msg.sender != minter) revert NotMinter();
        _;
    }

    constructor(address minter_) ERC721("StockClash Badge", "CLASH") Ownable(msg.sender) {
        minter = minter_;
    }

    function setMinter(address minter_) external onlyOwner {
        minter = minter_;
        emit MinterSet(minter_);
    }

    /// @notice Mint a badge. Only StockClash may call this.
    function mint(
        address to,
        uint8 kind,
        uint256 battleId,
        uint256 seasonId,
        bytes32 stockA,
        bytes32 stockB,
        uint8 side
    ) external onlyMinter returns (uint256 tokenId) {
        if (kind != KIND_WINNER && kind != KIND_CHAMPION) revert InvalidKind();
        tokenId = nextTokenId++;
        badges[tokenId] =
            BadgeData({kind: kind, battleId: battleId, seasonId: seasonId, stockA: stockA, stockB: stockB, side: side});
        _safeMint(to, tokenId);
        emit BadgeMinted(tokenId, to, kind, battleId, seasonId);
    }

    /// @notice Soulbound: transfers are blocked, minting (from == 0) allowed.
    function _update(address to, uint256 tokenId, address auth) internal override returns (address) {
        address from = _ownerOf(tokenId);
        if (from != address(0)) revert Soulbound();
        return super._update(to, tokenId, auth);
    }

    function _bytes32ToString(bytes32 value) internal pure returns (string memory) {
        uint256 len = 0;
        while (len < 32 && value[len] != 0) {
            len++;
        }
        bytes memory out = new bytes(len);
        for (uint256 i = 0; i < len; i++) {
            out[i] = value[i];
        }
        return string(out);
    }

    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);
        BadgeData storage b = badges[tokenId];
        string memory kindName = b.kind == KIND_WINNER ? "Battle Winner" : "Season Champion";
        string memory name = string.concat("StockClash ", kindName, " #", tokenId.toString());
        string memory sideText = b.kind == KIND_WINNER
            ? string.concat("Voted for the winning side (", _bytes32ToString(b.side == 1 ? b.stockA : b.stockB), ")")
            : "Season champion - most winning votes";
        string memory json = string.concat(
            '{"name":"',
            name,
            '","description":"',
            sideText,
            ' in StockClash Season ',
            b.seasonId.toString(),
            '. Soulbound: non-transferable.","attributes":['
            '{"trait_type":"Kind","value":"',
            kindName,
            '"},{"trait_type":"Season","value":',
            b.seasonId.toString(),
            '},{"trait_type":"Battle","value":',
            b.battleId.toString(),
            '},{"trait_type":"Stock A","value":"',
            _bytes32ToString(b.stockA),
            '"},{"trait_type":"Stock B","value":"',
            _bytes32ToString(b.stockB),
            '"}]}'
        );
        return string.concat("data:application/json;base64,", Base64.encode(bytes(json)));
    }
}
